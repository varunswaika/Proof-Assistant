#!/bin/bash
###############################################################################
# Database Restore Script for Proof Assistant
###############################################################################
# This script restores the database from a backup file.
#
# Features:
# - Validates backup file exists
# - Backs up current database before restore
# - Decompresses and restores backup
# - Provides rollback capability
#
# Usage:
#   ./scripts/restore.sh <backup-file.db.gz>
#
# Example:
#   ./scripts/restore.sh backups/proofs_20250110_020000.db.gz
###############################################################################

set -e  # Exit on error

# Configuration
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB_PATH="${PROJECT_ROOT}/backend/proofs.db"
BACKUP_DIR="${PROJECT_ROOT}/backups"
LOG_FILE="${BACKUP_DIR}/restore.log"

# Log function
log() {
    echo "$(date '+%Y-%m-%d %H:%M:%S') - $1" | tee -a "$LOG_FILE"
}

# Check if backup file argument provided
if [ -z "$1" ]; then
    echo "Usage: $0 <backup-file.db.gz>"
    echo ""
    echo "Available backups:"
    ls -lh "$BACKUP_DIR"/proofs_*.db.gz 2>/dev/null || echo "  No backups found"
    exit 1
fi

BACKUP_FILE="$1"

# Check if backup file exists
if [ ! -f "$BACKUP_FILE" ]; then
    log "ERROR: Backup file not found: $BACKUP_FILE"
    exit 1
fi

log "========================================="
log "Starting database restore"
log "Backup file: $BACKUP_FILE"

# Verify backup integrity before proceeding
log "Verifying backup integrity..."
gunzip -t "$BACKUP_FILE"

if [ $? -ne 0 ]; then
    log "ERROR: Backup file is corrupted!"
    exit 1
fi

log "Backup file verified successfully"

# Backup current database before restore
if [ -f "$DB_PATH" ]; then
    TIMESTAMP=$(date +%Y%m%d_%H%M%S)
    CURRENT_BACKUP="${DB_PATH}.before_restore_${TIMESTAMP}"

    log "Backing up current database to: $CURRENT_BACKUP"
    cp "$DB_PATH" "$CURRENT_BACKUP"

    if [ $? -eq 0 ]; then
        log "Current database backed up successfully"
    else
        log "ERROR: Failed to backup current database"
        exit 1
    fi
else
    log "No existing database found, proceeding with restore"
fi

# Decompress and restore
log "Decompressing and restoring backup..."
gunzip -c "$BACKUP_FILE" > "$DB_PATH"

if [ $? -eq 0 ]; then
    log "Database restored successfully"
else
    log "ERROR: Restore failed"

    # Attempt to restore previous database
    if [ -f "$CURRENT_BACKUP" ]; then
        log "Attempting to restore previous database..."
        mv "$CURRENT_BACKUP" "$DB_PATH"
        log "Previous database restored"
    fi

    exit 1
fi

# Verify restored database
log "Verifying restored database..."
if command -v sqlite3 &> /dev/null; then
    sqlite3 "$DB_PATH" "PRAGMA integrity_check;" > /dev/null 2>&1

    if [ $? -eq 0 ]; then
        log "Database integrity check passed"
    else
        log "WARNING: Database integrity check failed"
    fi
else
    log "WARNING: sqlite3 not found, skipping integrity check"
fi

# Show database info
if [ -f "$DB_PATH" ]; then
    DB_SIZE=$(du -h "$DB_PATH" | cut -f1)
    log "Restored database size: $DB_SIZE"
fi

log "Restore completed successfully"
log "========================================="

echo ""
echo "IMPORTANT: If you backed up the current database, it is saved as:"
echo "  $CURRENT_BACKUP"
echo ""
echo "To rollback this restore, run:"
echo "  mv \"$CURRENT_BACKUP\" \"$DB_PATH\""
echo ""

exit 0
