
import {
    randomBytes,
    scrypt,
    timingSafeEqual
} from "node:crypto";

import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

const options = {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024
};

export const hashPassword = async password => {

    const salt = randomBytes(16).toString("hex");

    const hash = await scryptAsync(
        password,
        salt,
        64,
        options
    );

    return `${salt}:${hash.toString("hex")}`;
};

export const verifyPassword = async (
    password,
    storedHash
) => {

    const [salt, hash] = storedHash.split(":");

    const storedBuffer = Buffer.from(hash, "hex");

    const derivedBuffer = await scryptAsync(
        password,
        salt,
        64,
        options
    );

    return (
        storedBuffer.length === derivedBuffer.length &&
        timingSafeEqual(storedBuffer, derivedBuffer)
    );
};
