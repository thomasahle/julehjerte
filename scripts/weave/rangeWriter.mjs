/**
 * The writing end of the range coder a small recording's frames are written with (static/weave/unpack.js has the reading end and
 * says what is written): the binary coder of LZMA. `bit(odds, index, bit)` writes a bit by its odds (of 2048, learnt as it
 * goes), `direct(count, value)` a number of `count` plain bits, `bytes()` ends the writing and gives what was written.
 */
export function rangeWriter() {
	/** @type {number[]} */
	const out = [];
	let low = 0, range = 0xffffffff, cache = 0, pending = 1;
	const shift = () => {
		if (low < 0xff000000 || low >= 0x100000000) {
			const carry = low >= 0x100000000 ? 1 : 0;
			let byte = cache;
			do { out.push((byte + carry) & 255); byte = 255; } while (--pending);
			cache = Math.floor(low / 0x1000000) & 255;
		}
		pending++;
		low = (low % 0x1000000) * 256;
	};
	const more = () => { if (range < 0x1000000) { range = (range << 8) >>> 0; shift(); } };
	return {
		/** @param {Uint16Array} odds @param {number} index @param {number} bit */
		bit(odds, index, bit) {
			const p = odds[index], bound = (range >>> 11) * p;
			if (bit) { low += bound; range -= bound; odds[index] = p - (p >> 5); }
			else { range = bound; odds[index] = p + ((2048 - p) >> 5); }
			more();
			return bit;
		},
		/** @param {number} count @param {number} value */
		direct(count, value) {
			for (let k = count - 1; k >= 0; k--) {
				range >>>= 1;
				if (value >> k & 1) low += range;
				more();
			}
			return value;
		},
		bytes() {
			for (let k = 0; k < 5; k++) shift();
			return Uint8Array.from(out);
		}
	};
}
