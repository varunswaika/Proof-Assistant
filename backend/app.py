"""Flask application for Proof Assistant backend.

This module provides the main Flask application factory and configuration for the
UNSW Proof Assistant backend. It handles application initialization, middleware setup,
static file serving, error handling, and logging configuration.

The application supports:
    - RESTful API endpoints for proof management
    - Session-based authentication
    - Rate limiting for API protection
    - CORS for cross-origin requests
    - Static file serving for the Vue.js frontend
    - Comprehensive logging
"""

import os
import logging
from pathlib import Path
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from dotenv import load_dotenv

# Configuration loaded from environment variables
PROJECT_ROOT = Path(__file__).parent.parent

# Load .env file before reading any environment variables
load_dotenv(PROJECT_ROOT / '.env')

HOST = os.getenv("HOST", "localhost")
PORT = int(os.getenv("PORT", "40000"))
DEBUG = os.getenv("DEBUG", "true").lower() in ("true", "1", "yes")
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "*")
RATE_LIMIT_DEFAULT = os.getenv("RATE_LIMIT_DEFAULT", "100 per minute")
RATE_LIMIT_ADMIN = os.getenv("RATE_LIMIT_ADMIN", "10 per minute")
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()
PUBLIC_DIR = str(PROJECT_ROOT / os.getenv("PUBLIC_DIR", "dist"))
RATE_LIMIT_ENABLED = True

# Base path for subpath deployment (e.g., /proof-assistant)
# Must match the BASE_PATH used during frontend build and nginx proxy path
BASE_PATH = os.getenv("BASE_PATH", "/").rstrip('/')  # Remove trailing slash for consistency

# Logging configuration
LOG_DIR = PROJECT_ROOT / "backend" / "logs"
LOG_DIR.mkdir(parents=True, exist_ok=True)

logging.basicConfig(
    level=getattr(logging, LOG_LEVEL, logging.INFO),
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler(str(LOG_DIR / 'app.log'))
    ]
)

logger = logging.getLogger(__name__)


def create_app():
    """Create and configure the Flask application.

    Initializes a Flask application with all necessary middleware, blueprints,
    and error handlers. This factory pattern allows for easier testing and
    multiple application instances.

    Returns:
        Flask: Configured Flask application instance with:
            - CORS enabled for cross-origin requests
            - Rate limiting configured per endpoint
            - API routes registered under /api prefix
            - Static file serving for Vue.js SPA
            - Error handlers for common HTTP status codes

    Notes:
        The application enforces a 1MB maximum request size and disables
        JSON key sorting to preserve insertion order.
    """
    app = Flask(__name__, static_folder=None)

    app.config['MAX_CONTENT_LENGTH'] = 1048576
    app.config['JSON_SORT_KEYS'] = False

    CORS(app, origins=CORS_ORIGINS.split(',') if CORS_ORIGINS != '*' else '*')

    def get_rate_limit_key():
        """Determine the rate limit key for the current request.

        Uses the bearer token from the Authorization header if present,
        otherwise falls back to the client IP address. This allows
        rate limiting to be applied per-user when authenticated.

        Returns:
            str: Rate limit key (token or IP address).
        """
        auth = request.headers.get('Authorization', '')
        if auth.startswith('Bearer '):
            return auth[7:]
        return get_remote_address()

    limiter = Limiter(
        app=app,
        key_func=get_rate_limit_key,
        storage_uri="memory://",
        enabled=RATE_LIMIT_ENABLED,
        default_limits=[RATE_LIMIT_DEFAULT]
    )

    app.limiter = limiter

    # Periodic session cleanup
    import atexit
    from apscheduler.schedulers.background import BackgroundScheduler
    from backend import db as database

    def cleanup_sessions_task():
        """Background task to clean up expired sessions."""
        try:
            deleted = database.cleanup_expired_sessions()
            if deleted > 0:
                logger.info(f"Cleaned up {deleted} expired sessions")
        except Exception as e:
            logger.error(f"Session cleanup failed: {e}")

    def process_email_queue_task():
        """Background task to process queued emails."""
        try:
            from backend import email_queue
            import os
            from dotenv import load_dotenv

            # Load SMTP config from backend/.env
            env_path = Path(__file__).parent / '.env'
            if env_path.exists():
                load_dotenv(str(env_path), override=True)

            smtp_config = {
                'server': os.getenv('SMTP_SERVER'),
                'port': int(os.getenv('SMTP_PORT', 587)),
                'user': os.getenv('SMTP_USER'),
                'password': os.getenv('SMTP_PASSWORD')
            }

            # Only process if SMTP is configured
            if all(smtp_config.values()):
                stats = email_queue.process_queue(smtp_config)
                if stats['sent'] > 0 or stats['failed'] > 0:
                    logger.info(
                        f"Email queue processed: "
                        f"{stats['sent']} sent, {stats['failed']} failed, "
                        f"{stats['pending']} pending"
                    )
        except Exception as e:
            logger.error(f"Email queue processing failed: {e}")

    scheduler = BackgroundScheduler()
    scheduler.add_job(func=cleanup_sessions_task, trigger="interval", hours=1)
    scheduler.add_job(func=process_email_queue_task, trigger="interval", minutes=5)
    scheduler.start()

    # Shut down the scheduler when exiting the app
    atexit.register(lambda: scheduler.shutdown())

    from backend.routes import api

    # Register API blueprint with base path prefix
    api_prefix = f'{BASE_PATH}/api' if BASE_PATH else '/api'
    app.register_blueprint(api, url_prefix=api_prefix)

    with app.app_context():
        limiter.limit(RATE_LIMIT_ADMIN, per_method=True)(app.view_functions.get('api.admin_verify'))
        limiter.limit("5 per minute", per_method=True)(app.view_functions.get('api.login'))
        limiter.limit("3 per hour", per_method=True)(app.view_functions.get('api.request_password'))

    # Static file serving with base path support
    if BASE_PATH:
        # When deployed at subpath, serve files only under that subpath
        @app.route(f'{BASE_PATH}/', defaults={'filename': 'index.html'})
        @app.route(f'{BASE_PATH}/<path:filename>')
        @limiter.exempt  # Exempt static files from rate limiting
        def serve_static(filename):
            """Serve static files from the public directory for subpath deployment.

            When BASE_PATH is set (e.g., /proof-assistant), all requests to
            /proof-assistant/* are handled here. Supports both direct file requests
            and SPA routing by falling back to index.html.

            Args:
                filename (str): Path to the requested file relative to public directory.

            Returns:
                Response: File contents with no-cache headers, or 404 error.

            Notes:
                API routes are handled separately by the blueprint registration.
            """
            # Reject API routes (should be handled by blueprint, but safety check)
            if filename.startswith('api/'):
                return jsonify({"error": "Not found"}), 404

            try:
                response = send_from_directory(PUBLIC_DIR, filename)
                response.headers['Cache-Control'] = 'no-store'
                return response

            except Exception:
                # SPA fallback - serve index.html for client-side routing
                try:
                    response = send_from_directory(PUBLIC_DIR, 'index.html')
                    response.headers['Cache-Control'] = 'no-store'
                    return response
                except Exception:
                    return jsonify({"error": "Not found"}), 404
    else:
        # Root path deployment (BASE_PATH = /)
        @app.route('/', defaults={'filename': 'index.html'})
        @app.route('/<path:filename>')
        @limiter.exempt  # Exempt static files from rate limiting
        def serve_static(filename):
            """Serve static files from the public directory for root deployment.

            Handles both direct file requests and SPA routing. If a requested
            file is not found, serves index.html to support client-side routing
            in the Vue.js application.

            Args:
                filename (str): Path to the requested file relative to public directory.

            Returns:
                Response: File contents with no-cache headers, or 404 error.

            Notes:
                API routes (paths starting with 'api/') are explicitly rejected
                to prevent conflicts with backend API endpoints.
            """
            if filename.startswith('api/'):
                return jsonify({"error": "Not found"}), 404

            try:
                response = send_from_directory(PUBLIC_DIR, filename)
                response.headers['Cache-Control'] = 'no-store'
                return response

            except Exception:
                try:
                    response = send_from_directory(PUBLIC_DIR, 'index.html')
                    response.headers['Cache-Control'] = 'no-store'
                    return response
                except Exception:
                    return jsonify({"error": "Not found"}), 404

    @app.errorhandler(400)
    def bad_request(e):
        """Handle HTTP 400 Bad Request errors.

        Args:
            e (Exception): The error exception.

        Returns:
            tuple: JSON response and status code 400.
        """
        return jsonify({"success": False, "error": "Bad request"}), 400

    @app.errorhandler(401)
    def unauthorized(e):
        """Handle HTTP 401 Unauthorized errors.

        Args:
            e (Exception): The error exception.

        Returns:
            tuple: JSON response and status code 401.
        """
        return jsonify({"success": False, "error": "Unauthorized"}), 401

    @app.errorhandler(404)
    def not_found(e):
        """Handle HTTP 404 Not Found errors.

        Args:
            e (Exception): The error exception.

        Returns:
            tuple: JSON response and status code 404.
        """
        return jsonify({"success": False, "error": "Not found"}), 404

    @app.errorhandler(429)
    def rate_limit_exceeded(e):
        """Handle HTTP 429 Rate Limit Exceeded errors.

        Logs the IP address that exceeded the rate limit.

        Args:
            e (Exception): The error exception.

        Returns:
            tuple: JSON response and status code 429.
        """
        logger.warning(f"Rate limit exceeded: {request.remote_addr}")
        return jsonify({"success": False, "error": "Rate limit exceeded"}), 429

    @app.errorhandler(500)
    def internal_error(e):
        """Handle HTTP 500 Internal Server Error.

        Logs the full exception traceback for debugging.

        Args:
            e (Exception): The error exception.

        Returns:
            tuple: JSON response and status code 500.
        """
        logger.error(f"Internal error: {e}", exc_info=True)
        return jsonify({"success": False, "error": "Internal server error"}), 500

    @app.after_request
    def set_security_headers(response):
        """Set security headers on all responses.

        Adds comprehensive security headers to protect against common web vulnerabilities:
        - X-Content-Type-Options: Prevents MIME type sniffing
        - X-Frame-Options: Prevents clickjacking attacks
        - X-XSS-Protection: Enables browser XSS filtering
        - Strict-Transport-Security: Enforces HTTPS connections
        - Content-Security-Policy: Controls resource loading

        Args:
            response (Response): Flask response object.

        Returns:
            Response: Modified response with security headers.

        Notes:
            CSP is more permissive in DEBUG mode to allow inline scripts.
            In production (DEBUG=False), stricter CSP policies should be used.
        """
        # Prevent MIME type sniffing
        response.headers['X-Content-Type-Options'] = 'nosniff'

        # Prevent clickjacking
        response.headers['X-Frame-Options'] = 'DENY'

        # Enable XSS protection
        response.headers['X-XSS-Protection'] = '1; mode=block'

        # Enforce HTTPS (only in production)
        if not DEBUG:
            response.headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'

        # Content Security Policy
        # Note: Adjust CSP based on your needs. This is a permissive policy for development.
        if DEBUG:
            # More permissive CSP for development
            csp = (
                "default-src 'self'; "
                "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://varunswaika.github.io; "
                "style-src 'self' 'unsafe-inline' https://varunswaika.github.io; "
                "img-src 'self' data: https:; "
                "font-src 'self' data: https://varunswaika.github.io; "
                "connect-src 'self'; "
                "frame-ancestors 'none';"
            )
        else:
            # Stricter CSP for production
            csp = (
                "default-src 'self'; "
                "script-src 'self' https://varunswaika.github.io; "
                "style-src 'self' 'unsafe-inline' https://varunswaika.github.io; "  # KaTeX: inline styles; the varun-ui shell
                "img-src 'self' data:; "
                "font-src 'self' data: https://varunswaika.github.io; "  # KaTeX's and the shell's fonts
                "connect-src 'self'; "
                "frame-ancestors 'none';"
            )

        response.headers['Content-Security-Policy'] = csp

        return response

    @app.before_request
    def log_request_info():
        """Log incoming requests for debugging purposes.

        Excludes health check endpoints to reduce log noise.
        """
        if not request.path.startswith('/api/health'):
            logger.debug(f"{request.method} {request.path}")

    # Register custom error handlers
    from backend.errors import register_error_handlers
    register_error_handlers(app)

    logger.info("Application created successfully")
    return app


def run_server():
    """Run the Flask application server.

    In production mode (DEBUG=False), uses Waitress WSGI server for production-grade
    performance with multi-threading. In debug mode, uses Flask's development server
    with auto-reload.

    Displays the admin password banner on startup.

    Notes:
        Waitress Configuration:
        - threads: Number of worker threads (default: 4)
        - channel_timeout: Socket timeout in seconds (default: 120)
        - Handles multiple concurrent requests efficiently
        - Production-ready with proper error handling
    """
    app = create_app()

    # Only display banner once (skip in reloader parent process)
    if not DEBUG or os.environ.get('WERKZEUG_RUN_MAIN') == 'true':
        from backend.admin_manager import display_admin_password_banner
        display_admin_password_banner()

    logger.info(f"Starting server on http://{HOST}:{PORT}")
    logger.info(f"Debug: {DEBUG}, Rate limiting: {RATE_LIMIT_ENABLED}")

    if DEBUG:
        # Development mode: Use Flask's development server with auto-reload
        logger.info("Running in DEBUG mode with Flask development server")
        app.run(host=HOST, port=PORT, debug=True)
    else:
        # Production mode: Use Waitress WSGI server
        from waitress import serve
        logger.info("Running in PRODUCTION mode with Waitress WSGI server (4 threads)")
        serve(app, host=HOST, port=PORT, threads=4, channel_timeout=120)


if __name__ == '__main__':
    run_server()
