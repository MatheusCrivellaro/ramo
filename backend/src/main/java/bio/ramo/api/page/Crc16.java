package bio.ramo.api.page;

import java.nio.charset.StandardCharsets;

/** CRC16/CCITT-FALSE (poly 0x1021, init 0xFFFF) — checksum do BR Code PIX (campo EMV 63). */
final class Crc16 {

    private Crc16() {}

    static String hex(String data) {
        int crc = 0xFFFF;
        for (byte b : data.getBytes(StandardCharsets.UTF_8)) {
            crc ^= (b & 0xFF) << 8;
            for (int i = 0; i < 8; i++) {
                crc = (crc & 0x8000) != 0 ? (crc << 1) ^ 0x1021 : crc << 1;
                crc &= 0xFFFF;
            }
        }
        return String.format("%04X", crc);
    }
}
