import { createCipheriv } from "node:crypto";
import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import {
  desEncrypt,
  vncAuthResponse,
} from "plgg-vnc/Rfb/usecase/des";

const hex = (bytes: Uint8Array): string =>
  Buffer.from(bytes).toString("hex");
const bytes = (value: string) =>
  Uint8Array.from(Buffer.from(value, "hex"));

test("DES agrees with the worked textbook example", () =>
  check(
    hex(
      desEncrypt(bytes("133457799bbcdff1"))(
        bytes("0123456789abcdef"),
      ),
    ),
    toBe("85e813540f0ab405"),
  ));

test("DES agrees with OpenSSL over many keys and blocks", () =>
  all(
    Array.from({ length: 24 }, (_, n) => {
      const key = Uint8Array.from(
        { length: 8 },
        (__, i) => (n * 73 + i * 41 + 5) & 255,
      );
      const data = Uint8Array.from(
        { length: 16 },
        (__, i) => (n * 29 + i * 97) & 255,
      );
      // triple DES under one key is single DES
      const cipher = createCipheriv(
        "des-ede3-ecb",
        Buffer.concat([key, key, key]),
        null,
      );
      cipher.setAutoPadding(false);
      return check(
        hex(desEncrypt(key)(data)),
        toBe(hex(cipher.update(data))),
      );
    }),
  ));

test("a VNC answer uses eight password bytes and no more", () => {
  const challenge = Uint8Array.from(
    { length: 16 },
    (_, i) => i,
  );
  const answer = (password: string) =>
    hex(vncAuthResponse(password)(challenge));
  return all([
    check(
      answer("password"),
      toBe(answer("password-and-more")),
    ),
    check(
      answer("password") === answer("passwore"),
      toBe(false),
    ),
    check(answer("").length, toBe(32)),
  ]);
});
