#!/bin/bash
###############################################################################
# Database Backup Script for Proof Assistant
###############################################################################
# This script creates compressed backups of the SQLite database with
# automatic cleanup of old backups.
#
# Features:
# - Creates timestamped backups
# - Compresses backups with gzip
# - Verifies backup integrity
# - Keeps last 30 days of backups
# - Logs all operations
#
# Usage:
#   ./scripts/backup.sh
#
# Cron Setup (daily at 2 AM):
#   0 2 * * * /path/to/proof-assistant/scripts/backup.sh
###############################################################################

set -e  # Exit on error

# Configuration
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB_PATH="${PROJECT_ROOT}/backend/proofs.db"
BACKUP_DIR="${PROJECT_ROOT}/backups"
RETENTION_DAYS=30
LOG_FILE="${BACKUP_DIR}/backup.log"

# Create backup directory if it doesn't exist
mkdir -p "$BACKUP_DIR"

# Log function
log() {
    echo "$(date '+%Y-%m-%d %H:%M:%S') - $1" | tee -a "$LOG_FILE"
}

# Check if database exists
if [ ! -f "$DB_PATH" ]; then
    log "ERROR: Database not found at $DB_PATH"
    exit 1
fi

# Create backup filename with timestamp
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/proofs_${TIMESTAMP}.db"

log "Starting backup..."

# Perform backup using SQLite's backup command
# This is safer than just copying the file as it handles locked databases
if command -v sqlite3 &> /dev/null; then
    sqlite3 "$DB_PATH" ".backup '$BACKUP_FILE'" 2>&1 | tee -a "$LOG_FILE"

    if [ $? -eq 0 ]; then
        log "Backup created: ${BACKUP_FILE}"
    else
        log "ERROR: Backup failed"
        exit 1
    fi
else
    # Fallback to cp if sqlite3 not available (not recommended for production)
    log "WARNING: sqlite3 command not found, using cp instead"
    cp "$DB_PATH" "$BACKUP_FILE"
fi

# Get backup size
BACKUP_SIZE=$(du -h "$BACKUP_FILE" | cut -f1)
log "Backup size: ${BACKUP_SIZE}"

# Compress backup
log "Compressing backup..."
gzip "$BACKUP_FILE"

if [ $? -eq 0 ]; then
    COMPRESSED_SIZE=$(du -h "${BACKUP_FILE}.gz" | cut -f1)
    log "Backup compressed: ${BACKUP_FILE}.gz (${COMPRESSED_SIZE})"
else
    log "ERROR: Compression failed"
    exit 1
fi

# Verify backup integrity
log "Verifying backup integrity..."
gunzip -t "${BACKUP_FILE}.gz"

if [ $? -eq 0 ]; then
    log "Backup verified successfully"
else
    log "ERROR: Backup verification failed!"
    exit 1
fi

# Delete old backups (keep last RETENTION_DAYS days)
log "Cleaning up old backups (keeping last ${RETENTION_DAYS} days)..."
DELETED_COUNT=$(find "$BACKUP_DIR" -name "proofs_*.db.gz" -mtime +$RETENTION_DAYS -delete -print | wc -l)

if [ "$DELETED_COUNT" -gt 0 ]; then
    log "Deleted ${DELETED_COUNT} old backup(s)"
else
    log "No old backups to delete"
fi

# Count total backups
TOTAL_BACKUPS=$(find "$BACKUP_DIR" -name "proofs_*.db.gz" | wc -l)
log "Total backups: ${TOTAL_BACKUPS}"

# Calculate total backup size
TOTAL_SIZE=$(du -sh "$BACKUP_DIR" | cut -f1)
log "Total backup directory size: ${TOTAL_SIZE}"

log "Backup completed successfully"
log "----------------------------------------"

exit 0
