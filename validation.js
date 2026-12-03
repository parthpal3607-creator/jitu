/**
 * CPBA Validation, Formatting, and Security Helpers
 * Mirrors includes/functions.php from the CPBA specification.
 */
(function (global) {
  'use strict';

  function clean(v) {
    return String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  }

  function escapeHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function money(v) {
    const num = Number(v) || 0;
    return 'Rs. ' + num.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function numberFmt(v) {
    const num = Number(v) || 0;
    return num.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function toYmd(dateObj) {
    return (
      dateObj.getFullYear() +
      '-' +
      pad2(dateObj.getMonth() + 1) +
      '-' +
      pad2(dateObj.getDate())
    );
  }

  function parseDateStr(d) {
    if (!d) return null;
    const s = String(d).trim();
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
    if (!m) {
      const dt = new Date(s);
      return isNaN(dt.getTime()) ? null : dt;
    }
    return new Date(
      Number(m[1]),
      Number(m[2]) - 1,
      Number(m[3]),
      Number(m[4] || 0),
      Number(m[5] || 0),
      Number(m[6] || 0)
    );
  }

  function fmtDate(d) {
    const dt = parseDateStr(d);
    if (!dt) return '';
    return pad2(dt.getDate()) + '-' + pad2(dt.getMonth() + 1) + '-' + dt.getFullYear();
  }

  function fmtDatetime(d) {
    const dt = parseDateStr(d);
    if (!dt) return '';
    return fmtDate(d) + ' ' + pad2(dt.getHours()) + ':' + pad2(dt.getMinutes());
  }

  function validName(v) {
    return /^[A-Za-z ]{2,60}$/.test(String(v == null ? '' : v));
  }

  function validEmail(v) {
    const s = String(v == null ? '' : v);
    if (s.length > 100) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
  }

  function validMobile(v) {
    return /^[6-9][0-9]{9}$/.test(String(v == null ? '' : v));
  }

  function strongPassword(v) {
    const s = String(v == null ? '' : v);
    return s.length >= 8 && /[A-Za-z]/.test(s) && /[0-9]/.test(s);
  }

  function validPrice(v) {
    const s = String(v == null ? '' : v);
    if (!/^[0-9]+(\.[0-9]{1,2})?$/.test(s)) return false;
    const num = parseFloat(s);
    return num > 0 && num < 99999999;
  }

  function validInt(v, min = 0) {
    const s = String(v == null ? '' : v);
    if (!/^[0-9]+$/.test(s)) return false;
    const num = parseInt(s, 10);
    return num >= min && num < 100000000;
  }

  function validDate(d) {
    const s = String(d == null ? '' : d);
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return false;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const day = Number(m[3]);
    if (mo < 1 || mo > 12 || day < 1 || day > 31) return false;
    const dt = new Date(y, mo - 1, day);
    return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === day;
  }

  function classifyCustomer(count, highMin = 5, regularMin = 2) {
    const c = Number(count) || 0;
    if (c >= highMin) return 'High';
    if (c >= regularMin) return 'Regular';
    return 'Occasional';
  }

  function badge(status) {
    const map = {
      Completed: 'success',
      Pending: 'warning',
      Cancelled: 'danger',
      High: 'success',
      Regular: 'primary',
      Occasional: 'secondary',
      Active: 'success',
      Inactive: 'secondary'
    };
    const cls = map[status] || 'secondary';
    return '<span class="badge badge-' + cls + '">' + escapeHtml(status) + '</span>';
  }

  /**
   * Pure synchronous SHA-256 implementation so password hashing works
   * identically on file:// and http:// without external dependencies.
   */
  function sha256Hex(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const maxWord = Math.pow(2, 32);
    const words = [];
    const utf8 = unescape(encodeURIComponent(ascii));
    const bitLength = utf8.length * 8;

    const hash = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const k = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];

    for (let i = 0; i < utf8.length; i += 1) {
      words[i >> 2] |= utf8.charCodeAt(i) << ((3 - (i % 4)) * 8);
    }
    words[utf8.length >> 2] |= 0x80 << ((3 - (utf8.length % 4)) * 8);
    words[(((bitLength + 64) >>> 9) << 4) + 15] = bitLength;

    for (let j = 0; j < words.length; j += 16) {
      const w = words.slice(j, j + 16);
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i += 1) {
        if (i >= 16) {
          const w15 = w[i - 15] | 0;
          const w2 = w[i - 2] | 0;
          const s0 = rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3);
          const s1 = rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
        }
        const a = hash[0], b = hash[1], c = hash[2], d = hash[3];
        const e = hash[4], f = hash[5], g = hash[6], h = hash[7];
        const S1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + k[i] + (w[i] | 0)) | 0;
        const S0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) | 0;

        hash[7] = g;
        hash[6] = f;
        hash[5] = e;
        hash[4] = (d + temp1) | 0;
        hash[3] = c;
        hash[2] = b;
        hash[1] = a;
        hash[0] = (temp1 + temp2) | 0;
      }
      for (let i = 0; i < 8; i += 1) {
        hash[i] = (hash[i] + oldHash[i]) | 0;
      }
    }

    let result = '';
    for (let i = 0; i < 8; i += 1) {
      const val = hash[i] < 0 ? hash[i] + maxWord : hash[i];
      result += val.toString(16).padStart(8, '0');
    }
    return result;
  }

  function hashPassword(password) {
    return '$js256$' + sha256Hex('cpba_salt_2026:' + String(password));
  }

  function verifyPassword(password, storedHash) {
    return hashPassword(password) === storedHash;
  }

  global.CPBAValidation = {
    clean,
    escapeHtml,
    e: escapeHtml,
    money,
    numberFmt,
    toYmd,
    parseDateStr,
    fmtDate,
    fmtDatetime,
    validName,
    validEmail,
    validMobile,
    strongPassword,
    validPrice,
    validInt,
    validDate,
    classifyCustomer,
    badge,
    hashPassword,
    verifyPassword
  };
})(window);
