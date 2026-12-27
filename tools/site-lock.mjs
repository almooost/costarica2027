import { createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const iterations = 600000;
const [action, input, output] = process.argv.slice(2);
if (!["encrypt", "decrypt"].includes(action) || !input || !output || process.argv.length !== 5) {
  console.error("Usage: node tools/site-lock.mjs encrypt|decrypt INPUT OUTPUT");
  process.exit(1);
}

async function readPin() {
  if (!process.stdin.isTTY) {
    let value = "";
    for await (const chunk of process.stdin) value += chunk;
    return value.replace(/[\r\n]+$/, "");
  }
  process.stdout.write("PIN: ");
  process.stdin.setRawMode(true);
  process.stdin.resume();
  return new Promise((resolve, reject) => {
    let value = "";
    process.stdin.on("data", (chunk) => {
      for (const byte of chunk) {
        if (byte === 3) {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          reject(new Error("Cancelled"));
          return;
        }
        if (byte === 10 || byte === 13) {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdout.write("\n");
          resolve(value);
          return;
        }
        if (byte === 127 || byte === 8) value = value.slice(0, -1);
        else if (byte >= 48 && byte <= 57) value += String.fromCharCode(byte);
      }
    });
  });
}

try {
  const pin = await readPin();
  if (!/^\d{6}$/.test(pin)) throw new Error("PIN must contain exactly six digits.");
  if (action === "encrypt") {
    const salt = randomBytes(16);
    const iv = randomBytes(12);
    const key = pbkdf2Sync(pin, salt, iterations, 32, "sha256");
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const ciphertext = Buffer.concat([cipher.update(await readFile(input)), cipher.final(), cipher.getAuthTag()]);
    const payload = {
      version: 1,
      iterations,
      salt: salt.toString("base64"),
      iv: iv.toString("base64"),
      ciphertext: ciphertext.toString("base64")
    };
    await writeFile(output, JSON.stringify(payload) + "\n", { mode: 0o600 });
  } else {
    const payload = JSON.parse(await readFile(input, "utf8"));
    if (payload.version !== 1 || payload.iterations !== iterations) throw new Error("Unsupported encrypted page format.");
    const salt = Buffer.from(payload.salt, "base64");
    const iv = Buffer.from(payload.iv, "base64");
    const ciphertext = Buffer.from(payload.ciphertext, "base64");
    if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 16) throw new Error("Invalid encrypted page.");
    const key = pbkdf2Sync(pin, salt, iterations, 32, "sha256");
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(ciphertext.subarray(-16));
    const plaintext = Buffer.concat([decipher.update(ciphertext.subarray(0, -16)), decipher.final()]);
    await writeFile(output, plaintext, { mode: 0o600, flag: "wx" });
  }
  console.log(action === "encrypt" ? "Page encrypted." : "Page decrypted.");
} catch (error) {
  console.error("Unable to process the page:", error.message);
  process.exitCode = 1;
}
