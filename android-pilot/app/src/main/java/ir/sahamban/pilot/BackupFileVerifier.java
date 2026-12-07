package ir.sahamban.pilot;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;

/** Bounded, exact byte-for-byte verifier for a document written through SAF. */
public final class BackupFileVerifier {
    private BackupFileVerifier() {}

    public static boolean matches(InputStream input, byte[] expected, int maxBytes)
            throws IOException {
        if (input == null || expected == null || maxBytes < 1 || expected.length > maxBytes) {
            throw new IllegalArgumentException("Invalid backup verification arguments");
        }
        ByteArrayOutputStream readback = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int total = 0;
        int count;
        while ((count = input.read(buffer)) != -1) {
            total += count;
            if (total > maxBytes) throw new IOException("BACKUP_READBACK_TOO_LARGE");
            readback.write(buffer, 0, count);
        }
        return Arrays.equals(expected, readback.toByteArray());
    }
}
