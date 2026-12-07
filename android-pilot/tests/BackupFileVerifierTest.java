package ir.sahamban.pilot;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

public final class BackupFileVerifierTest {
    private static byte[] bytes(String value) {
        return value.getBytes(StandardCharsets.UTF_8);
    }
    private static void expect(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }
    public static void main(String[] args) throws Exception {
        byte[] original = bytes("{\"format\":\"sahamban-local-backup\",\"schema\":1}");
        expect(BackupFileVerifier.matches(new ByteArrayInputStream(original), original, 256 * 1024),
                "identical saved document must pass");
        expect(!BackupFileVerifier.matches(new ByteArrayInputStream(bytes("different")), original, 256 * 1024),
                "different saved document must fail");
        expect(!BackupFileVerifier.matches(new ByteArrayInputStream(new byte[0]), original, 256 * 1024),
                "empty saved document must fail");
        boolean bounded = false;
        try {
            BackupFileVerifier.matches(new ByteArrayInputStream(new byte[257]), new byte[1], 256);
        } catch (IOException expected) {
            bounded = "BACKUP_READBACK_TOO_LARGE".equals(expected.getMessage());
        }
        expect(bounded, "oversized readback must fail closed");
        System.out.println("PASS BackupFileVerifier: exact match, mismatch, empty and size limit");
    }
}
