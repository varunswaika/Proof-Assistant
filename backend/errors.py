"""Custom exception classes and error handlers for the Proof Assistant API.

This module provides structured error handling with:
- Custom exception classes for different error types
- Consistent JSON error responses
- Proper HTTP status codes
- Error logging without exposing internal details to users
"""

import logging
from flask import jsonify

logger = logging.getLogger(__name__)


class APIError(Exception):
    """Base exception class for API errors.

    Attributes:
        message (str): Human-readable error message
        status_code (int): HTTP status code to return
        details (dict): Optional additional error details
    """

    status_code = 400

    def __init__(self, message, status_code=None, details=None):
        """Initialize API error.

        Args:
            message (str): Error message to display to user.
            status_code (int, optional): HTTP status code. Defaults to class attribute.
            details (dict, optional): Additional error context.
        """
        super().__init__(message)
        self.message = message
        if status_code is not None:
            self.status_code = status_code
        self.details = details


class ValidationError(APIError):
    """Input validation failed.

    Raised when user-provided data doesn't meet requirements.
    Examples: invalid email format, missing required field, value out of range.
    """

    status_code = 400


class AuthenticationError(APIError):
    """Authentication failed.

    Raised when credentials are invalid or missing.
    Examples: wrong password, invalid token, missing auth header.
    """

    status_code = 401


class AuthorizationError(APIError):
    """User not authorized for this action.

    Raised when user lacks permission for the requested operation.
    Examples: accessing another user's data, admin-only endpoint.
    """

    status_code = 403


class NotFoundError(APIError):
    """Requested resource not found.

    Raised when the requested entity doesn't exist.
    Examples: invalid problem ID, proof not found, user not found.
    """

    status_code = 404


class ConflictError(APIError):
    """Request conflicts with current state.

    Raised when operation would create an inconsistent state.
    Examples: duplicate zID, username already taken, custom law in use.
    """

    status_code = 409


class RateLimitError(APIError):
    """Rate limit exceeded.

    Raised when user has made too many requests in a time window.
    """

    status_code = 429


class ServerError(APIError):
    """Internal server error occurred.

    Raised when an unexpected server-side error occurs.
    Should be rare if validation and error handling are comprehensive.
    """

    status_code = 500


def handle_api_error(error):
    """Convert APIError to JSON response.

    Formats the error as a consistent JSON structure and logs it.
    Does not expose internal details to the user.

    Args:
        error (APIError): The exception that was raised.

    Returns:
        tuple: (JSON response, HTTP status code)
    """
    response = {
        "success": False,
        "error": error.message
    }

    # Include details if provided (only for validation errors)
    if error.details and isinstance(error, ValidationError):
        response["details"] = error.details

    # Log the error with appropriate level
    if error.status_code >= 500:
        logger.error(
            f"{error.__class__.__name__}: {error.message}",
            exc_info=True,
            extra={"details": error.details} if error.details else {}
        )
    elif error.status_code == 401 or error.status_code == 403:
        logger.warning(
            f"{error.__class__.__name__}: {error.message}",
            extra={"details": error.details} if error.details else {}
        )
    else:
        logger.info(
            f"{error.__class__.__name__}: {error.message}",
            extra={"details": error.details} if error.details else {}
        )

    return jsonify(response), error.status_code


def handle_unexpected_error(error):
    """Handle unexpected exceptions.

    Catches any unhandled exception, logs it with full traceback,
    and returns a generic error message to the user (security).

    Args:
        error (Exception): The unexpected exception.

    Returns:
        tuple: (JSON response, HTTP status code 500)
    """
    # Log full traceback for debugging
    logger.error(
        f"Unexpected error: {error.__class__.__name__}: {str(error)}",
        exc_info=True
    )

    # Don't expose internal details to users
    return jsonify({
        "success": False,
        "error": "An unexpected error occurred. Please try again later."
    }), 500


def register_error_handlers(app):
    """Register error handlers with Flask application.

    Args:
        app (Flask): Flask application instance.
    """
    app.register_error_handler(APIError, handle_api_error)
    app.register_error_handler(Exception, handle_unexpected_error)
