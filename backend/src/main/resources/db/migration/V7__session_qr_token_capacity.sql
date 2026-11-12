-- Signed QR tokens include a unique identifier so refreshes within one second
-- invalidate the previous code. Keep existing tokens without truncation.
ALTER TABLE attendance_sessions ALTER COLUMN qr_token_hash TYPE TEXT;
