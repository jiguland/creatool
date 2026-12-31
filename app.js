/*!
 * 크리툴 (Creatool) — app.js
 * 블로그·인스타 창작자·프리랜서를 위한 올인원 작업대
 * 100% 브라우저 로컬 처리 (입력한 글·이미지·계산 기록을 서버로 보내지 않습니다)
 *
 * 구성
 *   0. 설정·상수·공통 유틸
 *   1. 글자수 세기 (Intl.Segmenter · EUC-KR · UTF-8 · 인스타 줄바꿈)
 *   2. 해시태그 정리
 *   3. 원고료 세금 (사업소득 2.2%·3.3% / 기타소득 8.8% / 과세최저한 / 역산)
 *   4. 부가세 · 견적 (일반 vs 간이 비교)
 *   5. 경량 ZIP 생성기 (STORE + CRC32, 외부 라이브러리 없음)
 *   6. 화면(DOM) 바인딩
 */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && typeof root === 'object') root.Creatool = api;
  if (root && root.document) {
    if (root.document.readyState === 'loading') {
      root.document.addEventListener('DOMContentLoaded', function () { api.init(); });
    } else {
      api.init();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  /* ======================================================================
   * 0. 설정 · 상수 · 공통 유틸
   * ==================================================================== */

  var APP_VERSION = '1.0.0';

  var DEFAULT_CONFIG = Object.freeze({
    brand: '크리툴',
    brandEn: 'Creatool',
    domain: 'https://jiguland.github.io/creatool',
    tagline: '블로거·인스타 창작자·프리랜서를 위한 올인원 작업대',
    description: '',
    contactEmail: 'hello@creatool.kr',
    year: 2026
  });

  var STORAGE_KEYS = Object.freeze({
    draft: 'creatool.v1.draft',
    tagGroups: 'creatool.v1.tagGroups',
    phrases: 'creatool.v1.phrases',
    settlements: 'creatool.v1.settlements',
    lastTab: 'creatool.v1.lastTab',
    favorites: 'creatool.v1.favorites',
    recent: 'creatool.v1.recent'
  });

  /* 도구 모음(허브) 기본 즐겨찾기 — 첫 방문에도 비어 보이지 않게 */
  var DEFAULT_FAVORITES = Object.freeze(['counter', 'compress', 'tax']);

  var INSTA_FILLERS = Object.freeze({ braille: '\u2800', hangul: '\u3164' });

  var HASHTAG_LIMIT = 30;

  var CAROUSEL_RATIOS = Object.freeze({
    '4:5': { w: 1080, h: 1350 },
    '1:1': { w: 1080, h: 1080 },
    '3:4': { w: 1080, h: 1440 }
  });

  var PLATFORM_LIMITS = Object.freeze([
    { id: 'ig-caption', name: '인스타 캡션', limit: 2200, hint: '본문 + 해시태그 포함' },
    { id: 'ig-profile', name: '인스타 프로필 소개', limit: 150, hint: '이름 제외 · 소개 문구' },
    { id: 'x', name: 'X (트위터)', limit: 280, hint: '한글 2자 가중치 미적용 · 단순 글자수' },
    { id: 'threads', name: '스레드', limit: 500, hint: '본문 1개 기준' },
    { id: 'naver-title', name: '네이버 블로그 제목', limit: 100, hint: '제목 입력칸 기준' }
  ]);

  /* 공정위(추천·보증 심사지침) · 체험단 · 쿠팡 파트너스 기본 문구 */
  var DEFAULT_PHRASES = Object.freeze([
    {
      id: 'fair-basic',
      badge: '공정위',
      label: '경제적 이해관계 기본 표시',
      text: '이 게시물은 ○○로부터 경제적 대가(제품·원고료 등)를 받아 작성했습니다. 경제적 이해관계가 있음을 밝힙니다.'
    },
    {
      id: 'fair-product',
      badge: '공정위',
      label: '제품 제공 + 솔직 후기',
      text: '이 글은 ○○로부터 제품을 무상으로 제공받아 작성했습니다. 해당 업체와 경제적 이해관계가 있으며, 직접 사용해 본 솔직한 의견입니다.'
    },
    {
      id: 'fair-paid',
      badge: '공정위',
      label: '원고료·협찬 표시',
      text: '본 콘텐츠는 ○○의 원고료(협찬)를 받아 작성한 글입니다. 업체로부터 경제적 대가를 지급받았음을 밝힙니다.'
    },
    {
      id: 'experience',
      badge: '체험단',
      label: '체험단 후기',
      text: '본 포스팅은 ○○ 체험단을 통해 제품(서비스)을 제공받아 작성한 솔직한 후기입니다.'
    },
    {
      id: 'visit-service',
      badge: '체험단',
      label: '매장·서비스 무료 체험',
      text: '이 글은 ○○ 매장의 서비스를 무료로 제공받아 작성한 후기입니다. 방문 경험은 직접 체험한 내용을 바탕으로 했습니다.'
    },
    {
      id: 'coupang',
      badge: '쿠팡 파트너스',
      label: '쿠팡 파트너스 공식 문구',
      text: '이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받고 있습니다.'
    },
    {
      id: 'reels',
      badge: '숏폼·릴스',
      label: '릴스·숏폼 광고 표시',
      text: '광고 | ○○로부터 제품과 원고료를 지원받아 제작했습니다.'
    }
  ]);

  function getConfig() {
    var cfg = (root && root.CREATOOL_CONFIG) || {};
    var out = {};
    var k;
    for (k in DEFAULT_CONFIG) out[k] = DEFAULT_CONFIG[k];
    for (k in cfg) {
      if (cfg[k] !== undefined && cfg[k] !== null && cfg[k] !== '') out[k] = cfg[k];
    }
    return out;
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function formatNumber(n) {
    var v = Number(n);
    if (!isFinite(v)) return '0';
    v = Math.round(v);
    var neg = v < 0;
    var s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return neg ? '-' + s : s;
  }

  function formatBytes(n) {
    var v = Number(n) || 0;
    if (v < 1024) return Math.round(v) + ' B';
    if (v < 1024 * 1024) return (v / 1024).toFixed(1).replace(/\.0$/, '') + ' KB';
    if (v < 1024 * 1024 * 1024) return (v / (1024 * 1024)).toFixed(2).replace(/\.?0+$/, '') + ' MB';
    return (v / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  }

  /** '1,234,000원' 같은 문자열 → 숫자 1234000 (음수·공백 무시, 숫자만 취함) */
  function toAmount(value) {
    if (typeof value === 'number') return isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
    var digits = String(value == null ? '' : value).replace(/[^\d]/g, '');
    if (!digits) return 0;
    var n = Number(digits);
    return isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function toISODate(d) {
    var dt = d instanceof Date ? d : new Date(d);
    if (isNaN(dt.getTime())) dt = new Date();
    return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
  }

  function currentMonthKey(now) {
    var d = now instanceof Date ? now : new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  }

  function monthKeyOf(dateStr) {
    var m = /^(\d{4})-(\d{2})/.exec(String(dateStr || ''));
    return m ? m[1] + '-' + m[2] : null;
  }

  function shiftMonthKey(key, delta) {
    var m = /^(\d{4})-(\d{2})$/.exec(String(key || ''));
    if (!m) return currentMonthKey();
    var d = new Date(Number(m[1]), Number(m[2]) - 1 + delta, 1);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  }

  function formatMonthLabel(key) {
    var m = /^(\d{4})-(\d{2})$/.exec(String(key || ''));
    if (!m) return '';
    return m[1] + '년 ' + Number(m[2]) + '월';
  }

  function readJson(key, fallback) {
    try {
      var raw = root.localStorage.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch (e) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      root.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ======================================================================
   * 1. 글자수 세기 — Intl.Segmenter(문자소) · EUC-KR · UTF-8
   * ==================================================================== */

  var _segmenter;

  function getSegmenter() {
    if (_segmenter !== undefined) return _segmenter;
    _segmenter = null;
    try {
      if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
        _segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });
      }
    } catch (e) {
      _segmenter = null;
    }
    return _segmenter;
  }

  /** 사람이 보는 ‘글자’(문자소) 단위로 나눈 배열. 이모지 결합 문자(ZWJ·피부톤·국기)도 1개로 묶는다. */
  function splitGraphemes(text) {
    var s = String(text == null ? '' : text);
    var out = [];
    if (!s) return out;
    var seg = getSegmenter();
    var it, part;
    if (seg) {
      it = seg.segment(s);
      for (part of it) out.push(part.segment);
    } else {
      for (part of s) out.push(part);
    }
    return out;
  }

  function countGraphemes(text) {
    return splitGraphemes(text).length;
  }

  var _utf8Encoder;

  function utf8Bytes(text) {
    var s = String(text == null ? '' : text);
    if (!s) return 0;
    if (typeof TextEncoder !== 'undefined') {
      if (!_utf8Encoder) _utf8Encoder = new TextEncoder();
      return _utf8Encoder.encode(s).length;
    }
    var bytes = 0;
    for (var ch of s) {
      var cp = ch.codePointAt(0);
      if (cp <= 0x7f) bytes += 1;
      else if (cp <= 0x7ff) bytes += 2;
      else if (cp <= 0xffff) bytes += 3;
      else bytes += 4;
    }
    return bytes;
  }

  var _eucKrSet = null;

  /** EUC-KR(CP949)로 인코딩 가능한 비ASCII 문자 집합 — TextDecoder('euc-kr')로 한 번만 만들어 캐시 */
  function getEucKrSet() {
    if (_eucKrSet) return _eucKrSet;
    var set = new Set();
    try {
      if (typeof TextDecoder !== 'undefined') {
        var td = new TextDecoder('euc-kr');
        var buf = new Uint8Array(2);
        // KS X 1001 영역(lead 0xA1~0xFE · trail 0xA1~0xFE) + CP949 확장 영역(lead 0x81~0xA0 · trail 0x41~0xFE)
        for (var lead = 0x81; lead <= 0xfe; lead++) {
          var tMin = lead <= 0xa0 ? 0x41 : 0x81;
          var tMax = lead <= 0xa0 ? 0xfe : 0xfe;
          for (var trail = tMin; trail <= tMax; trail++) {
            var isTrail = lead <= 0xa0
              ? ((trail >= 0x41 && trail <= 0x5a) || (trail >= 0x61 && trail <= 0x7a) || trail >= 0x81)
              : trail >= 0xa1;
            if (!isTrail) continue;
            buf[0] = lead;
            buf[1] = trail;
            var ch = td.decode(buf);
            if (ch && ch.indexOf('\uFFFD') === -1 && ch !== '\uFFFD') {
              var cp = ch.codePointAt(0);
              if (cp >= 0x80 && ch.length === String.fromCodePoint(cp).length) set.add(ch);
            }
          }
        }
      }
    } catch (e) {
      /* TextDecoder euc-kr 미지원 환경 */
    }
    _eucKrSet = set;
    return set;
  }

  /**
   * EUC-KR(2바이트) 기준 바이트 수
   *  - ASCII 1B · 한글/한자 등 EUC-KR 문자 2B · 줄바꿈(\n) 2B(Windows CRLF 기준)
   *  - EUC-KR에 없는 문자(이모지 등)는 대체문자('?') 1B로 계산
   */
  function eucKrBytes(text) {
    var s = String(text == null ? '' : text);
    if (!s) return 0;
    var bytes = 0;
    var set = null;
    for (var ch of s) {
      var cp = ch.codePointAt(0);
      if (ch === '\n') { bytes += 2; continue; }
      if (ch === '\r') continue;
      if (cp <= 0x7f) { bytes += 1; continue; }
      if ((cp >= 0xac00 && cp <= 0xd7a3) || (cp >= 0x3131 && cp <= 0x318e)) { bytes += 2; continue; }
      if (!set) set = getEucKrSet();
      bytes += set.has(ch) ? 2 : 1;
    }
    return bytes;
  }

  var _emojiRe = null;

  function isEmojiGrapheme(g) {
    try {
      if (!_emojiRe) _emojiRe = new RegExp('\\p{Extended_Pictographic}', 'u');
      return _emojiRe.test(g);
    } catch (e) {
      return false;
    }
  }

  function countTextStats(text) {
    var s = String(text == null ? '' : text);
    var graphemes = splitGraphemes(s);
    var charsNoSpace = 0;
    var emojis = 0;
    for (var i = 0; i < graphemes.length; i++) {
      var g = graphemes[i];
      if (g.trim() !== '') charsNoSpace++;
      if (isEmojiGrapheme(g)) emojis++;
    }
    var breakMatches = s.match(/\r\n|\r|\n/g);
    var breaks = breakMatches ? breakMatches.length : 0;
    return {
      chars: graphemes.length,            // 공백 포함 글자수 (문자소 기준)
      charsNoSpace: charsNoSpace,         // 공백·줄바꿈 제외
      lines: s === '' ? 0 : breaks + 1,   // 줄 수
      breaks: breaks,                     // 줄바꿈 수
      emojis: emojis,                     // 이모지 개수
      jsLength: s.length,                 // JS .length (비교용)
      utf8Bytes: utf8Bytes(s),
      eucKrBytes: eucKrBytes(s)
    };
  }

  /**
   * 인스타 줄바꿈 유지 변환
   *  - filler: '2800'(U+2800 점자 빈칸, 기본) | '3164'(U+3164 한글 채움)
   *  - mode  : 'blank'(빈 줄만 채움, 기본) | 'all'(첫 줄을 제외한 모든 줄 앞에 채움)
   *  - text  : 변환된 문자열, inserted: 넣은 채움 문자 개수
   */
  function convertInstaNewlines(text, options) {
    var opts = options || {};
    var filler = (opts.filler === '3164' || opts.filler === '\u3164') ? '\u3164' : '\u2800';
    var mode = opts.mode === 'all' ? 'all' : 'blank';
    var normalized = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    if (!normalized) return { text: '', inserted: 0, filler: filler };
    var lines = normalized.split('\n');
    var inserted = 0;
    var i;
    if (mode === 'all') {
      for (i = 1; i < lines.length; i++) {
        if (lines[i].charAt(0) !== filler) {
          lines[i] = filler + lines[i];
          inserted++;
        }
      }
    } else {
      var endsWithNewline = normalized.charAt(normalized.length - 1) === '\n';
      for (i = 0; i < lines.length; i++) {
        if (endsWithNewline && i === lines.length - 1) continue; // 맨 끝 빈 줄은 채우지 않음
        if (lines[i].trim() === '') {
          lines[i] = filler;
          inserted++;
        }
      }
    }
    return { text: lines.join('\n'), inserted: inserted, filler: filler };
  }

  function countChar(text, ch) {
    if (!ch) return 0;
    var s = String(text == null ? '' : text);
    var n = 0;
    var idx = 0;
    while ((idx = s.indexOf(ch, idx)) !== -1) { n++; idx += ch.length; }
    return n;
  }

  /* ======================================================================
   * 2. 해시태그 정리
   * ==================================================================== */

  /**
   * 입력 문자열 → 해시태그 배열 (중복 제거, # 자동 부착, NFC 정규화)
   *  - 공백·쉼표·줄바꿈·세미콜론 등으로 구분, '#' 없이 써도 자동으로 붙음
   *  - 대소문자·유니코드 정규화(NFC/NFD)만 다르면 같은 태그로 간주
   */
  function parseHashtags(input) {
    var rawTokens = String(input == null ? '' : input).split(/[\s,;|/\\]+/u);
    var seen = new Set();
    var tags = [];
    var rawCount = 0;
    for (var i = 0; i < rawTokens.length; i++) {
      var token = rawTokens[i].trim();
      if (!token) continue;
      var cleaned = token.replace(/^#+/, '').replace(/#+$/, '').replace(/[^\p{L}\p{N}\p{M}_]/gu, '');
      if (!cleaned) continue;
      rawCount++;
      var normalized = cleaned.normalize('NFC');
      var key = normalized.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      tags.push('#' + normalized);
    }
    return { tags: tags, rawCount: rawCount, removed: rawCount - tags.length };
  }

  /** 정렬: 'input'(그대로) | 'alpha'(가나다순) | 'short'(짧은 순) | 'long'(긴 순) */
  function sortHashtags(tags, mode) {
    var arr = (tags || []).slice();
    if (mode === 'alpha') {
      arr.sort(function (a, b) { return a.localeCompare(b, 'ko'); });
    } else if (mode === 'short') {
      arr.sort(function (a, b) { return a.length - b.length || a.localeCompare(b, 'ko'); });
    } else if (mode === 'long') {
      arr.sort(function (a, b) { return b.length - a.length || a.localeCompare(b, 'ko'); });
    }
    return arr;
  }

  function hashtagStatus(count) {
    if (!count) return { level: 'empty', message: '해시태그를 입력해 주세요.' };
    if (count > HASHTAG_LIMIT) {
      return { level: 'danger', message: '인스타그램 한도(30개)를 ' + (count - HASHTAG_LIMIT) + '개 초과했어요. 초과분은 일부만 적용되거나 무시될 수 있어요.' };
    }
    if (count >= 25) {
      return { level: 'warn', message: '30개 한도에 가깝습니다(남은 자리 ' + (HASHTAG_LIMIT - count) + '개). 요즘은 핵심 5~10개만 다는 것을 권하기도 해요.' };
    }
    return { level: 'ok', message: '30개 한도까지 ' + (HASHTAG_LIMIT - count) + '개 여유가 있어요.' };
  }

  /* ======================================================================
   * 3. 원고료 세금 — 사업소득 2.2% / 3.3% / 기타소득 8.8%
   * ==================================================================== */

  var INCOME_TYPES = Object.freeze({
    business: { id: 'business', label: '사업소득', rateText: '2.2%' },
    other: { id: 'other', label: '기타소득', rateText: '8.8%' }
  });

  /**
   * 사업소득(원천징수대상 인적용역) 원천징수세율
   *  - reduced  : 2027.1.1 이후 지급분부터 일반 인적용역 — 소득세 2% + 지방소득세 0.2% = 2.2%
   *  - standard : 2026년까지 지급분·예외 직군(의료보건·보험모집·방문판매·음료품 배달 등) — 소득세 3% + 0.3% = 3.3%
   *  (소득세법 제129조 제1항 제3호, 법률 제22151호 · 부칙 제16조: 일한 날이 아니라 지급한 날 기준)
   */
  var BUSINESS_RATES = Object.freeze({
    reduced: { id: 'reduced', incomePct: 2, rateText: '2.2%', label: '2.2% (2027년 지급분~)' },
    standard: { id: 'standard', incomePct: 3, rateText: '3.3%', label: '3.3% (2026년 지급분·예외 직군)' }
  });
  var DEFAULT_BUSINESS_RATE = 'reduced';

  function businessRateOf(rateId) {
    return BUSINESS_RATES[rateId] || BUSINESS_RATES[DEFAULT_BUSINESS_RATE];
  }

  var OTHER_INCOME_LIMITS = Object.freeze({
    expenseRate: 0.6,      // 필요경비 60%
    taxableRate: 0.4,      // 과세표준 비율 = 40%
    incomeTaxRate: 0.2,    // 기타소득세 20%
    localRate: 0.1,        // 지방소득세 = 소득세의 10%
    thresholdIncome: 50000,// 과세최저한: 건별 기타소득금액 5만원 이하
    thresholdGross: 125000 //  → 지급액 12만 5,000원 이하 (소득세법 제84조)
  });

  /** 10원 미만 절사 */
  function floor10(n) {
    if (!isFinite(n)) return 0;
    return Math.floor(n / 10) * 10;
  }

  /** 사업소득 2.2%(기본, 2027년 지급분~) / 3.3%(표준): 소득세 N% + 지방소득세(소득세의 10%) · 각각 10원 미만 절사 */
  function computeBusinessIncome(grossInput, rateId) {
    var rate = businessRateOf(rateId);
    var gross = Math.max(0, Math.floor(Number(grossInput) || 0));
    // 소득세 = 지급액 × 2%(또는 3%), 10원 미만 절사
    var incomeTax = Math.floor(gross * rate.incomePct / 1000) * 10;
    // 지방소득세 = 소득세 × 10%, 10원 미만 절사
    var localTax = Math.floor(incomeTax / 100) * 10;
    var totalTax = incomeTax + localTax;
    return {
      type: 'business',
      rate: rate.id,
      rateText: rate.rateText,
      gross: gross,
      expense: 0,
      taxable: gross,
      incomeTax: incomeTax,
      localTax: localTax,
      totalTax: totalTax,
      net: gross - totalTax,
      effectiveRate: gross > 0 ? totalTax / gross : 0,
      exempt: false,
      exemptReason: ''
    };
  }

  /** 기타소득 8.8%: 필요경비 60% 차감 → 과세표준 × 20% + 지방세 10% · 12.5만원 이하 과세최저한 */
  function computeOtherIncome(grossInput) {
    var gross = Math.max(0, Math.floor(Number(grossInput) || 0));
    var exactTaxable = gross * OTHER_INCOME_LIMITS.taxableRate; // 지급액 × 40%
    var taxable = Math.floor(exactTaxable);                      // 기타소득금액 (원 미만 절사)
    var expense = gross - taxable;                               // 필요경비 60%
    var exempt = exactTaxable <= OTHER_INCOME_LIMITS.thresholdIncome; // 기타소득금액 ≤ 5만원
    var incomeTax = 0;
    var localTax = 0;
    if (!exempt && gross > 0) {
      incomeTax = Math.floor(taxable / 50) * 10; // 과세표준 × 20% → 10원 미만 절사 (taxable * 0.2 / 10 = taxable / 50)
      localTax = Math.floor(incomeTax / 100) * 10; // 소득세 × 10% → 10원 미만 절사
    }
    var totalTax = incomeTax + localTax;
    return {
      type: 'other',
      rate: '',
      rateText: '8.8%',
      gross: gross,
      expense: expense,
      taxable: taxable,
      incomeTax: incomeTax,
      localTax: localTax,
      totalTax: totalTax,
      net: gross - totalTax,
      effectiveRate: gross > 0 ? totalTax / gross : 0,
      exempt: exempt,
      exemptReason: exempt
        ? '과세최저한: 건별 기타소득금액이 5만 원 이하(지급액 12만 5,000원 이하)라 소득세를 떼지 않아요.'
        : ''
    };
  }

  function computeIncome(type, grossInput, rateId) {
    return type === 'other' ? computeOtherIncome(grossInput) : computeBusinessIncome(grossInput, rateId);
  }

  /**
   * 실수령액 → 세전 지급액 역산 (10원 절사 때문에 정확히 일치하지 않을 수 있어 가장 가까운 값을 찾는다)
   *  - 기타소득: 실수령 12만 5,000원 이하면 과세최저한 구간이라 세전 = 실수령
   */
  function grossFromNet(type, netInput, rateId) {
    var target = Math.max(0, Math.floor(Number(netInput) || 0));
    var rate = businessRateOf(rateId);
    if (target === 0) return computeIncome(type, 0, rate.id);
    if (type === 'other' && target <= OTHER_INCOME_LIMITS.thresholdGross) {
      return computeOtherIncome(target);
    }
    // 실효율: 사업소득 = 1 − (소득세율 × 1.1), 기타소득 = 1 − 8.8%
    var approxRate = type === 'other' ? 0.912 : (1 - rate.incomePct * 1.1 / 100);
    var estimate = Math.max(0, Math.round(target / approxRate));
    var best = null;
    var bestDiff = Infinity;
    var start = Math.max(0, estimate - 80);
    var end = estimate + 80;
    for (var g = start; g <= end; g++) {
      var r = computeIncome(type, g, rate.id);
      var diff = Math.abs(r.net - target);
      // 실수령이 가장 가까운 값 → 같으면 추정값(target/실효율)에 가까운 깔끔한 금액 → 그것도 같으면 작은 금액
      if (diff < bestDiff || (diff === bestDiff && best && Math.abs(g - estimate) < Math.abs(best.gross - estimate))) {
        bestDiff = diff;
        best = r;
      }
    }
    return best;
  }

  /* ======================================================================
   * 4. 부가세 · 견적
   * ==================================================================== */

  var VAT_RATE = 0.1;

  /** 2026년 기준 간이과세·부가가치율 상수 (부가가치세법 제61조·제69조, 시행령 제111조) */
  var VAT_LIMITS = Object.freeze({
    simplifiedMax: 104000000,     // 간이과세 대상: 직전 연도 공급대가 1억 400만원 미만
    exemptBelow: 48000000,        // 납부의무 면제: 공급대가 4,800만원 미만
    simplifiedCreditRate: 0.005   // 매입세금계산서 등 수취세액 공제: 매입 공급대가 × 0.5%
  });

  var VAT_INDUSTRY_RATES = Object.freeze([
    { rate: 15, label: '15% · 소매업·음식점업·재생용 재료수집 및 판매업' },
    { rate: 20, label: '20% · 제조업·농업·임업·어업·소화물 전문 운송업' },
    { rate: 25, label: '25% · 숙박업' },
    { rate: 30, label: '30% · 건설업·운수·창고업·정보통신업·그 밖의 서비스업' },
    { rate: 40, label: '40% · 금융·보험·전문·과학 및 기술서비스업·사업지원·임대·부동산 관련' }
  ]);

  /** 공급가액 → 부가세(10%, 원 단위 반올림) → 합계 */
  function vatFromSupply(supplyInput) {
    var supply = Math.max(0, Math.floor(Number(supplyInput) || 0));
    var vat = Math.round(supply * VAT_RATE);
    return { supply: supply, vat: vat, total: supply + vat };
  }

  /** 합계(VAT 포함) → 공급가액(반올림) → 부가세 */
  function vatFromTotal(totalInput) {
    var total = Math.max(0, Math.floor(Number(totalInput) || 0));
    var supply = Math.round(total / (1 + VAT_RATE));
    return { supply: supply, vat: total - supply, total: total };
  }

  /** 부가세 → 공급가액(×10) → 합계(×11) */
  function vatFromVat(vatInput) {
    var vat = Math.max(0, Math.floor(Number(vatInput) || 0));
    var supply = vat * 10;
    return { supply: supply, vat: vat, total: supply + vat };
  }

  /**
   * 일반과세자 vs 간이과세자 연간 비교
   *  - annualSales / annualPurchase: 공급대가(부가세 포함) 기준 연 매출·연 매입
   *  - valueAddedRate: 업종별 부가가치율 (%) — 15/20/25/30/40
   */
  function compareVatTypes(options) {
    var opts = options || {};
    var sales = Math.max(0, Math.floor(Number(opts.annualSales) || 0));
    var purchase = Math.max(0, Math.floor(Number(opts.annualPurchase) || 0));
    var rateNum = Number(opts.valueAddedRate);
    var vaRate = isFinite(rateNum) && rateNum > 0 ? rateNum : 30;

    // 일반과세자: 매출세액(공급대가 × 10/110) − 매입세액(공급대가 × 10/110)
    var generalOutput = Math.round(sales * 10 / 110);
    var generalInput = Math.round(purchase * 10 / 110);
    var generalPayable = generalOutput - generalInput;
    var general = { outputTax: generalOutput, inputTax: generalInput, payable: generalPayable };

    // 간이과세자: 매출 공급대가 × 부가가치율 × 10% − 매입 공급대가 × 0.5%
    var eligible = sales < VAT_LIMITS.simplifiedMax;
    var exempt = eligible && sales < VAT_LIMITS.exemptBelow;
    var simplified = null;
    if (eligible) {
      var outputTax = Math.round(sales * vaRate / 100 * 0.1);
      var credit = Math.min(outputTax, Math.round(purchase * VAT_LIMITS.simplifiedCreditRate));
      var payableRaw = Math.max(0, outputTax - credit);
      simplified = {
        outputTax: outputTax,
        inputCredit: credit,
        payableBeforeRelief: payableRaw,
        payable: exempt ? 0 : payableRaw
      };
    }

    var diff = null;
    var winner = null;
    if (simplified) {
      diff = general.payable - simplified.payable; // > 0 이면 간이가 유리(덜 냄)
      winner = diff > 0 ? 'simplified' : diff < 0 ? 'general' : 'tie';
    }

    var note;
    if (!eligible) {
      note = '연 공급대가가 1억 400만 원 이상이라 간이과세 대상이 아니에요. 일반과세자로 신고해요.';
    } else if (exempt) {
      note = '연 공급대가 4,800만 원 미만 → 간이과세 납부의무 면제(납부세액 0원). 단 세금계산서 발급분 등 별도 납부 대상은 제외돼요.';
    } else {
      note = '간이과세 대상(1억 400만 원 미만). 매입 공제는 세금계산서를 받은 매입 공급대가의 0.5%예요.';
    }

    return {
      sales: sales,
      purchase: purchase,
      valueAddedRate: vaRate,
      eligible: eligible,
      exempt: exempt,
      general: general,
      simplified: simplified,
      diff: diff,
      winner: winner,
      note: note
    };
  }

  /** 클라이언트 전송용 견적 안내 문구 */
  function buildQuoteText(options) {
    var o = options || {};
    var supply = Math.max(0, Math.floor(Number(o.supply) || 0));
    var vat = Math.max(0, Math.floor(Number(o.vat) || 0));
    var total = Math.max(0, Math.floor(Number(o.total) || 0));
    var client = String(o.client || '').trim();
    var work = String(o.work || '').trim() || '작업';
    var valid = String(o.valid || '').trim() || '7일';
    var lines = [];
    lines.push('안녕하세요' + (client ? ', ' + client : '') + '.');
    lines.push('요청하신 「' + work + '」 견적을 안내드립니다.');
    lines.push('');
    lines.push('· 공급가액: ' + formatNumber(supply) + '원');
    lines.push('· 부가가치세(10%): ' + formatNumber(vat) + '원');
    lines.push('· 합계(VAT 포함): ' + formatNumber(total) + '원');
    lines.push('');
    lines.push('· 견적 유효기간: ' + valid);
    lines.push('· 세금계산서: [발행 가능 / 발행 불가]  ← 해당 항목만 남겨 주세요');
    lines.push('· 입금 계좌: [은행 / 계좌번호 / 예금주]');
    lines.push('');
    lines.push('진행을 원하시면 편하게 회신 부탁드립니다. 감사합니다.');
    return lines.join('\n');
  }

  /* ======================================================================
   * 5. 경량 ZIP 생성기 (STORE + CRC32) — 외부 라이브러리·CDN 없음
   * ==================================================================== */

  var CRC32_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
    return table;
  })();

  function toUint8(data) {
    if (data instanceof Uint8Array) return data;
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    if (typeof data === 'string') return encodeUtf8(data);
    return encodeUtf8(String(data));
  }

  /** 문자열 → UTF-8 바이트 (TextEncoder가 없는 환경 폴백 포함) */
  function encodeUtf8(text) {
    var s = String(text == null ? '' : text);
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s);
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var cp = s.codePointAt(i);
      if (cp > 0xffff) i++;
      if (cp <= 0x7f) out.push(cp);
      else if (cp <= 0x7ff) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
      else if (cp <= 0xffff) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    }
    return new Uint8Array(out);
  }

  /** Blob.type 에서 확장자 판별 (WebP 미지원 브라우저는 PNG로 떨어짐) */
  function extFromBlob(blob, fallback) {
    var t = blob && blob.type;
    if (t === 'image/jpeg') return 'jpg';
    if (t === 'image/webp') return 'webp';
    if (t === 'image/png') return 'png';
    return fallback || 'png';
  }

  /** CRC32 (IEEE 802.3, ZIP 표준) — '123456789' → 0xCBF43926 */
  function crc32(bytes, seed) {
    var data = toUint8(bytes);
    var crc = ((seed === undefined ? 0 : seed) ^ 0xffffffff) >>> 0;
    for (var i = 0; i < data.length; i++) {
      crc = (CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8)) >>> 0;
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function dosDateTime(date) {
    var d = date instanceof Date && !isNaN(date.getTime()) ? date : new Date();
    var year = Math.max(1980, d.getFullYear());
    var time = ((d.getHours() & 0x1f) << 11) | ((d.getMinutes() & 0x3f) << 5) | ((Math.floor(d.getSeconds() / 2)) & 0x1f);
    var dateVal = (((year - 1980) & 0x7f) << 9) | (((d.getMonth() + 1) & 0x0f) << 5) | (d.getDate() & 0x1f);
    return { time: time, date: dateVal };
  }

  function sanitizeZipName(name) {
    var out = String(name == null ? '' : name)
      .replace(/[\u0000-\u001f\\/:*?"<>|]/g, '_')
      .replace(/^\.+/, '')
      .trim();
    if (!out) out = 'file';
    return out;
  }

  function sanitizeStem(name) {
    return String(name == null ? '' : name)
      .trim()
      .replace(/[\\/:*?"<>|\s]+/g, '_')
      .replace(/^[._]+|[._]+$/g, '');
  }

  /** ZIP(Store, 무압축) 빌더 — 파일 순서 그대로 담는다 */
  function ZipBuilder() {
    this.entries = [];
  }

  ZipBuilder.prototype.add = function (name, data, options) {
    this.entries.push({
      name: sanitizeZipName(name),
      data: toUint8(data),
      date: (options && options.date) || new Date()
    });
    return this;
  };

  ZipBuilder.prototype.buildBytes = function () {
    var parts = [];
    var central = [];
    var offset = 0;
    var i;

    for (i = 0; i < this.entries.length; i++) {
      var entry = this.entries[i];
      var nameBytes = encodeUtf8(entry.name);
      var data = entry.data;
      var crc = crc32(data);
      var dt = dosDateTime(entry.date);

      // Local file header (30 bytes + name)
      var lh = new Uint8Array(30);
      var lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);       // signature
      lv.setUint16(4, 20, true);               // version needed to extract (2.0)
      lv.setUint16(6, 0x0800, true);           // general purpose flag: UTF-8 파일명
      lv.setUint16(8, 0, true);                // compression method: 0 (store)
      lv.setUint16(10, dt.time, true);
      lv.setUint16(12, dt.date, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);     // compressed size
      lv.setUint32(22, data.length, true);     // uncompressed size
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);               // extra field length
      parts.push(lh, nameBytes, data);

      // Central directory header (46 bytes + name)
      var ch = new Uint8Array(46);
      var cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);       // signature
      cv.setUint16(4, 20, true);               // version made by
      cv.setUint16(6, 20, true);               // version needed
      cv.setUint16(8, 0x0800, true);           // flags: UTF-8
      cv.setUint16(10, 0, true);               // method: store
      cv.setUint16(12, dt.time, true);
      cv.setUint16(14, dt.date, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);               // extra length
      cv.setUint16(32, 0, true);               // comment length
      cv.setUint16(34, 0, true);               // disk number start
      cv.setUint16(36, 0, true);               // internal attrs
      cv.setUint32(38, 0, true);               // external attrs
      cv.setUint32(42, offset, true);          // relative offset of local header
      central.push(ch, nameBytes);

      offset += lh.length + nameBytes.length + data.length;
    }

    var centralSize = 0;
    for (i = 0; i < central.length; i++) centralSize += central[i].length;

    // End of central directory record (22 bytes)
    var eocd = new Uint8Array(22);
    var ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);                               // disk number
    ev.setUint16(6, 0, true);                               // disk with central dir
    ev.setUint16(8, this.entries.length & 0xffff, true);    // entries on this disk
    ev.setUint16(10, this.entries.length & 0xffff, true);   // total entries
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);                         // offset of central dir
    ev.setUint16(20, 0, true);                              // comment length

    var all = parts.concat(central, [eocd]);
    var total = 0;
    for (i = 0; i < all.length; i++) total += all[i].length;
    var out = new Uint8Array(total);
    var pos = 0;
    for (i = 0; i < all.length; i++) {
      out.set(all[i], pos);
      pos += all[i].length;
    }
    return out;
  };

  ZipBuilder.prototype.buildBlob = function () {
    return new Blob([this.buildBytes()], { type: 'application/zip' });
  };

  function createZip(files) {
    var zip = new ZipBuilder();
    var list = files || [];
    for (var i = 0; i < list.length; i++) {
      zip.add(list[i].name, list[i].data, { date: list[i].date });
    }
    return zip;
  }

  /* ======================================================================
   * 5-2. 정산 CSV · 합계
   * ==================================================================== */

  function csvEscape(v) {
    var s = String(v == null ? '' : v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  /** 정산 항목의 구분 라벨 — rate 가 없는 예전 사업소득 항목은 3.3%로 저장돼 있던 값이므로 3.3%로 표기한다 */
  function settlementTypeLabel(item) {
    var it = item && typeof item === 'object' ? item : { type: item };
    if (it.type === 'other') return '기타소득(8.8%)';
    return it.rate === 'reduced' ? '사업소득(2.2%)' : '사업소득(3.3%)';
  }

  /** 엑셀에서 한글 깨짐 없이 열리도록 UTF-8 BOM + CRLF */
  function buildSettlementCsv(items) {
    var header = ['날짜', '내용', '구분', '세전금액', '소득세', '지방소득세', '원천징수합계', '실수령액'];
    var lines = [header.join(',')];
    var list = items || [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      lines.push([
        it.date, it.title || '', settlementTypeLabel(it),
        it.gross, it.incomeTax, it.localTax, it.totalTax, it.net
      ].map(csvEscape).join(','));
    }
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }

  function summarizeSettlements(items) {
    var sum = { count: 0, gross: 0, incomeTax: 0, localTax: 0, totalTax: 0, net: 0 };
    var list = items || [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      sum.count++;
      sum.gross += Number(it.gross) || 0;
      sum.incomeTax += Number(it.incomeTax) || 0;
      sum.localTax += Number(it.localTax) || 0;
      sum.totalTax += Number(it.totalTax) || 0;
      sum.net += Number(it.net) || 0;
    }
    return sum;
  }

  /* ======================================================================
   * 5-3. 캐러셀 분할 기하 계산
   * ==================================================================== */

  /** 원본 이미지를 mode('horizontal' 좌→우 | 'vertical' 위→아래) 방향으로 n등분한 소스 영역 배열 */
  function computeImageSlices(srcW, srcH, mode, n) {
    var slices = [];
    var count = Math.max(1, Math.floor(n));
    for (var i = 0; i < count; i++) {
      if (mode === 'vertical') {
        var y0 = Math.round(i * srcH / count);
        var y1 = Math.round((i + 1) * srcH / count);
        slices.push({ sx: 0, sy: y0, sw: srcW, sh: Math.max(1, y1 - y0) });
      } else {
        var x0 = Math.round(i * srcW / count);
        var x1 = Math.round((i + 1) * srcW / count);
        slices.push({ sx: x0, sy: 0, sw: Math.max(1, x1 - x0), sh: srcH });
      }
    }
    return slices;
  }

  /** 슬라이드 비율에 꽉 차게(크롭 없이) 나뉘는 장 수 */
  function fitCountFor(srcW, srcH, mode, ratioW, ratioH) {
    var r = ratioW / ratioH;
    if (!srcW || !srcH || !r) return 1;
    if (mode === 'vertical') return Math.max(1, Math.round(srcH / (srcW / r)));
    return Math.max(1, Math.round(srcW / (srcH * r)));
  }

  /** 크롭·여백 설명 문구 */
  function describeFit(slice, opts) {
    var targetAspect = opts.W / opts.H;
    var sliceAspect = slice.sw / slice.sh;
    if (opts.fit === 'contain') {
      if (Math.abs(sliceAspect / targetAspect - 1) < 0.005) return '여백 없음';
      if (sliceAspect > targetAspect) {
        return '위아래 여백 ' + Math.round((1 - targetAspect / sliceAspect) * 100) + '%';
      }
      return '좌우 여백 ' + Math.round((1 - sliceAspect / targetAspect) * 100) + '%';
    }
    if (Math.abs(sliceAspect / targetAspect - 1) < 0.005) return '크롭 없음';
    if (sliceAspect > targetAspect) {
      return '슬라이드당 좌우 ' + Math.round(slice.sw - slice.sh * targetAspect) + 'px 잘림';
    }
    return '슬라이드당 위아래 ' + Math.round(slice.sh - slice.sw / targetAspect) + 'px 잘림';
  }

  /** 소스의 한 조각을 targetW×targetH 캔버스에 그린다 (cover=꽉 채우기, contain=단색 여백) */
  function drawSlice(ctx, image, slice, targetW, targetH, fit, bgColor) {
    ctx.save();
    if (bgColor) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, targetW, targetH);
    }
    var scale = fit === 'cover'
      ? Math.max(targetW / slice.sw, targetH / slice.sh)
      : Math.min(targetW / slice.sw, targetH / slice.sh);
    var dw = slice.sw * scale;
    var dh = slice.sh * scale;
    var dx = (targetW - dw) / 2;
    var dy = (targetH - dh) / 2;
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, slice.sx, slice.sy, slice.sw, slice.sh, dx, dy, dw, dh);
    ctx.restore();
  }

  /* ======================================================================
   * 6. 화면(DOM) 바인딩
   * ==================================================================== */

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function init() {
    if (init._done) return;
    init._done = true;
    try { applyBranding(); } catch (e) { console.error('[creatool] branding', e); }
    safeInit(initTabs);
    safeInit(initDropGuard);
    safeInit(initCounterTab);
    safeInit(initVaultTab);
    safeInit(initCarouselTab);
    safeInit(initCompressTab);
    safeInit(initTaxTab);
    safeInit(initVatTab);
  }

  function safeInit(fn) {
    try { fn(); } catch (e) { console.error('[creatool]', fn.name, e); }
  }

  function applyBranding() {
    var cfg = getConfig();
    var body = document.body;
    var tail = body ? body.getAttribute('data-title-tail') : '';
    if (tail) document.title = cfg.brand + '(' + cfg.brandEn + ') — ' + tail;

    $$('[data-brand]').forEach(function (el) { el.textContent = cfg.brand; });
    $$('[data-brand-en]').forEach(function (el) { el.textContent = cfg.brandEn; });
    $$('[data-year]').forEach(function (el) { el.textContent = String(cfg.year || new Date().getFullYear()); });
    $$('[data-contact-email]').forEach(function (el) {
      el.textContent = cfg.contactEmail;
      if (el.tagName === 'A') el.setAttribute('href', 'mailto:' + cfg.contactEmail);
    });

    var descMeta = document.querySelector('meta[name="description"][data-config-description]');
    if (descMeta && cfg.description) descMeta.setAttribute('content', cfg.description);

    var base = String(cfg.domain || '').replace(/\/+$/, '');
    if (base) {
      $$('link[rel="canonical"][data-path], meta[property="og:url"][data-path]').forEach(function (el) {
        var path = el.getAttribute('data-path') || '/';
        var url = base + path;
        if (el.tagName === 'LINK') el.setAttribute('href', url);
        else el.setAttribute('content', url);
      });
      $$('meta[property="og:image"], meta[name="twitter:image"]').forEach(function (el) {
        var cur = el.getAttribute('content') || '';
        var m = cur.match(/\/[^/]*$/);
        if (m && /^https?:\/\//.test(cur)) el.setAttribute('content', base + m[0]);
      });
    }
    $$('meta[property="og:site_name"]').forEach(function (el) {
      el.setAttribute('content', cfg.brand + ' ' + cfg.brandEn);
    });
  }

  /* ---------- 토스트 · 클립보드 · 다운로드 ---------- */

  var _toastTimer = null;

  function toast(message) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-show');
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 2600);
  }

  function copyText(text, okMessage) {
    var value = String(text == null ? '' : text);
    if (!value) {
      toast('복사할 내용이 없어요.');
      return Promise.resolve(false);
    }
    var fallback = function () {
      var ok = false;
      try {
        var ta = document.createElement('textarea');
        ta.value = value;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, value.length);
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e) { ok = false; }
      toast(ok ? (okMessage || '복사했어요!') : '복사에 실패했어요. 길게 눌러 직접 복사해 주세요.');
      return ok;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(value).then(function () {
        toast(okMessage || '복사했어요!');
        return true;
      }, fallback);
    }
    return Promise.resolve(fallback());
  }

  function downloadBlob(filename, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1500);
  }

  function loadImageFile(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var image = new Image();
      image.onload = function () { resolve({ image: image, url: url }); };
      image.onerror = function () { URL.revokeObjectURL(url); reject(new Error('decode-error')); };
      image.src = url;
    });
  }

  /* ---------- 탭 전환 · 도구 모음(허브) ---------- */

  var _tabHandlers = null;

  function initTabs() {
    var tablist = document.querySelector('.tabbar[role="tablist"]');
    if (!tablist) return;
    var tabs = $$('[role="tab"]', tablist);
    if (!tabs.length) return;
    var tabIds = tabs.map(function (t) { return t.getAttribute('data-tab'); });
    var hub = document.getElementById('hub');
    var hubBtn = document.getElementById('hub-btn');
    var favChips = document.getElementById('hub-fav-chips');
    var favEmpty = document.getElementById('hub-fav-empty');
    var recentChips = document.getElementById('hub-recent-chips');
    var recentEmpty = document.getElementById('hub-recent-empty');
    var brandHome = document.querySelector('[data-home]');
    var initialized = false;
    var favorites = loadFavorites();
    var recent = loadRecent();

    function validId(id) { return tabIds.indexOf(id) !== -1; }

    function loadFavorites() {
      try {
        var raw = root.localStorage.getItem(STORAGE_KEYS.favorites);
        if (raw) {
          var arr = JSON.parse(raw);
          if (Array.isArray(arr)) return arr.filter(validId);
        }
      } catch (e) {}
      return DEFAULT_FAVORITES.slice();
    }

    function loadRecent() {
      try {
        var raw = root.localStorage.getItem(STORAGE_KEYS.recent);
        if (raw) {
          var arr = JSON.parse(raw);
          if (Array.isArray(arr)) return arr.filter(validId).slice(0, 4);
        }
      } catch (e) {}
      return [];
    }

    function saveFavorites() {
      try { root.localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favorites)); } catch (e) {}
    }

    function saveRecent() {
      try { root.localStorage.setItem(STORAGE_KEYS.recent, JSON.stringify(recent)); } catch (e) {}
    }

    function tabButton(id) {
      for (var i = 0; i < tabs.length; i++) if (tabs[i].getAttribute('data-tab') === id) return tabs[i];
      return null;
    }

    function buildChip(id) {
      var tab = tabButton(id);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hub-chip';
      btn.setAttribute('data-open-tab', id);
      var icon = tab ? tab.querySelector('svg') : null;
      if (icon) {
        var ic = document.createElement('span');
        ic.className = 'hub-chip-icon';
        ic.setAttribute('aria-hidden', 'true');
        ic.appendChild(icon.cloneNode(true));
        btn.appendChild(ic);
      }
      var label = document.createElement('span');
      label.className = 'hub-chip-label';
      var textSpan = tab ? tab.querySelector('span') : null;
      label.textContent = textSpan ? textSpan.textContent : id;
      btn.appendChild(label);
      return btn;
    }

    function renderChipList(container, emptyEl, list) {
      if (!container) return;
      container.innerHTML = '';
      list.forEach(function (id) { container.appendChild(buildChip(id)); });
      if (emptyEl) emptyEl.hidden = list.length > 0;
      container.hidden = list.length === 0;
    }

    function renderHub() {
      renderChipList(favChips, favEmpty, favorites);
      renderChipList(recentChips, recentEmpty, recent);
      $$('.star-btn[data-fav]', hub || document).forEach(function (btn) {
        var on = favorites.indexOf(btn.getAttribute('data-fav')) !== -1;
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.classList.toggle('is-on', on);
      });
      $$('.tool-card[data-tool-card]', hub || document).forEach(function (card) {
        card.classList.toggle('is-fav', favorites.indexOf(card.getAttribute('data-tool-card')) !== -1);
      });
    }

    function recordRecent(id) {
      if (!validId(id)) return;
      recent = [id].concat(recent.filter(function (x) { return x !== id; })).slice(0, 4);
      saveRecent();
    }

    function isHubOpen() { return !!(hub && !hub.hidden); }

    function closeHub() {
      if (!hub) return;
      hub.hidden = true;
      document.body.classList.remove('is-hub');
      if (hubBtn) hubBtn.setAttribute('aria-expanded', 'false');
    }

    function openHub(resetScroll) {
      if (!hub) return;
      hub.hidden = false;
      document.body.classList.add('is-hub');
      if (hubBtn) hubBtn.setAttribute('aria-expanded', 'true');
      renderHub();
      try {
        if (root.location && root.location.hash !== '#home') history.replaceState(null, '', '#home');
      } catch (e) {}
      if (resetScroll !== false) {
        try { document.documentElement.scrollTop = 0; document.body.scrollTop = 0; } catch (e) {}
      }
    }

    function activate(id, focus) {
      var found = false;
      tabs.forEach(function (t) {
        var sel = t.getAttribute('data-tab') === id;
        if (sel) found = true;
        t.setAttribute('aria-selected', sel ? 'true' : 'false');
        t.tabIndex = sel ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !sel;
        if (sel) {
          if (focus) t.focus();
          if (t.scrollIntoView) {
            try { t.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); } catch (e) {}
          }
        }
      });
      if (!found) return;
      closeHub();
      try { root.localStorage.setItem(STORAGE_KEYS.lastTab, id); } catch (e) {}
      try { history.replaceState(null, '', '#' + id); } catch (e) {}
      if (initialized) {
        recordRecent(id);
        renderHub();
      }
    }

    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { activate(t.getAttribute('data-tab')); });
      t.addEventListener('keydown', function (e) {
        var next = -1;
        if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = tabs.length - 1;
        if (next >= 0) {
          e.preventDefault();
          activate(tabs[next].getAttribute('data-tab'), true);
        }
      });
    });

    /* 도구 모음(허브): 도구 카드·칩으로 열기, 별로 즐겨찾기 토글 */
    if (hub) {
      hub.addEventListener('click', function (e) {
        var target = e.target;
        if (!target || !target.closest) return;
        var star = target.closest('[data-fav]');
        if (star) {
          e.preventDefault();
          var fid = star.getAttribute('data-fav');
          var idx = favorites.indexOf(fid);
          if (idx === -1) favorites.push(fid); else favorites.splice(idx, 1);
          saveFavorites();
          renderHub();
          return;
        }
        var opener = target.closest('[data-open-tab]') || target.closest('[data-tool-card]');
        if (opener) {
          e.preventDefault();
          var openId = opener.getAttribute('data-open-tab') || opener.getAttribute('data-tool-card');
          if (validId(openId)) {
            activate(openId);
            try { document.documentElement.scrollTop = 0; document.body.scrollTop = 0; } catch (err) {}
          }
        }
      });
    }

    if (hubBtn) {
      hubBtn.addEventListener('click', function () { openHub(true); });
    }

    if (brandHome) {
      brandHome.addEventListener('click', function (e) {
        e.preventDefault();
        openHub(true);
      });
    }

    var hash = String(root.location && root.location.hash || '').replace('#', '');
    var hasHash = validId(hash);
    var saved = null;
    try { saved = root.localStorage.getItem(STORAGE_KEYS.lastTab); } catch (e) {}
    var savedOk = validId(saved);
    var homeByDefault = hub && (hash === 'home' || (!hasHash && !savedOk));
    activate(hasHash ? hash : (savedOk ? saved : 'counter'));
    initialized = true;
    if (homeByDefault) openHub(false);

    root.addEventListener('hashchange', function () {
      var h = String(root.location.hash || '').replace('#', '');
      if (h === 'home') openHub(true);
      else if (validId(h)) activate(h);
    });
  }

  /* ---------- 페이지 밖 드롭으로 파일이 열리는 것 방지 ---------- */

  function initDropGuard() {
    root.addEventListener('dragover', function (e) {
      if (e.dataTransfer && e.dataTransfer.types && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') !== -1) e.preventDefault();
    });
    root.addEventListener('drop', function (e) {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) e.preventDefault();
    });
  }

  function bindDropzone(dropEl, inputEl, pickBtn, onFiles, multiple) {
    if (!dropEl) return;
    var allowMultiple = !!multiple;
    if (pickBtn && inputEl) pickBtn.addEventListener('click', function () { inputEl.click(); });
    if (inputEl) {
      inputEl.addEventListener('change', function () {
        var files = Array.prototype.slice.call(inputEl.files || []);
        if (files.length) onFiles(allowMultiple ? files : files.slice(0, 1));
        inputEl.value = '';
      });
    }
    ['dragenter', 'dragover'].forEach(function (ev) {
      dropEl.addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); dropEl.classList.add('is-drag'); });
    });
    ['dragleave', 'dragend'].forEach(function (ev) {
      dropEl.addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); dropEl.classList.remove('is-drag'); });
    });
    dropEl.addEventListener('drop', function (e) {
      e.preventDefault();
      e.stopPropagation();
      dropEl.classList.remove('is-drag');
      var files = e.dataTransfer && e.dataTransfer.files ? Array.prototype.slice.call(e.dataTransfer.files) : [];
      if (files.length) onFiles(allowMultiple ? files : files.slice(0, 1));
    });
  }

  /* ======================================================================
   * 6-1. 탭 1 — 글자수 · SNS 변환
   * ==================================================================== */

  function initCounterTab() {
    var input = document.getElementById('counter-input');
    if (!input) return;
    var els = {
      save: document.getElementById('counter-save'),
      copy: document.getElementById('counter-copy'),
      clear: document.getElementById('counter-clear'),
      chars: document.getElementById('stat-chars'),
      nospace: document.getElementById('stat-nospace'),
      lines: document.getElementById('stat-lines'),
      euckr: document.getElementById('stat-euckr'),
      utf8: document.getElementById('stat-utf8'),
      jslen: document.getElementById('stat-jslen'),
      emojiWarn: document.getElementById('emoji-warning'),
      limitList: document.getElementById('limit-list'),
      customLimit: document.getElementById('custom-limit'),
      instaOut: document.getElementById('insta-output'),
      instaWarn: document.getElementById('insta-hidden-warning'),
      instaCopy: document.getElementById('insta-copy')
    };

    /* 플랫폼 한도 행 만들기 */
    var limitRows = {};
    function buildLimitRow(def) {
      var li = document.createElement('li');
      li.className = 'limit-item';
      li.innerHTML =
        '<div class="limit-top"><span class="limit-name">' + escapeHtml(def.name) + '</span>' +
        '<span class="limit-num"><strong>0</strong> / <span class="limit-den">' + formatNumber(def.limit) + '자</span></span></div>' +
        '<div class="meter"><span class="meter-fill"></span></div>' +
        '<div class="limit-foot"><span>' + escapeHtml(def.hint) + '</span><span class="limit-state ok"></span></div>';
      els.limitList.appendChild(li);
      return {
        li: li,
        num: li.querySelector('.limit-num strong'),
        den: li.querySelector('.limit-den'),
        fill: li.querySelector('.meter-fill'),
        state: li.querySelector('.limit-state'),
        limit: def.limit
      };
    }
    if (els.limitList) {
      els.limitList.innerHTML = '';
      PLATFORM_LIMITS.forEach(function (def) { limitRows[def.id] = buildLimitRow(def); });
      limitRows.custom = buildLimitRow({ name: '내 목표 글자수', limit: 1000, hint: '직접 입력한 목표' });
    }

    function updateLimitRow(row, chars) {
      var limit = row.limit;
      var pct = limit > 0 ? (chars / limit) * 100 : 0;
      row.num.textContent = formatNumber(chars);
      row.fill.style.width = Math.min(100, pct).toFixed(1) + '%';
      row.li.classList.toggle('is-over', chars > limit);
      row.li.classList.toggle('is-danger', pct > 100);
      row.li.classList.toggle('is-warn', pct > 85 && pct <= 100);
      row.state.classList.remove('ok', 'warn', 'danger');
      if (chars > limit) {
        row.state.classList.add('danger');
        row.state.textContent = formatNumber(chars - limit) + '자 초과';
      } else if (pct >= 85) {
        row.state.classList.add('warn');
        row.state.textContent = '한도까지 ' + formatNumber(limit - chars) + '자 남음';
      } else {
        row.state.classList.add('ok');
        row.state.textContent = '여유 ' + formatNumber(limit - chars) + '자';
      }
    }

    function getCustomLimit() {
      return Math.max(1, Math.floor(Number(els.customLimit && els.customLimit.value) || 1000));
    }

    function renderLimits(chars) {
      if (!els.limitList) return;
      PLATFORM_LIMITS.forEach(function (def) { updateLimitRow(limitRows[def.id], chars); });
      limitRows.custom.limit = getCustomLimit();
      limitRows.custom.den.textContent = formatNumber(limitRows.custom.limit) + '자';
      updateLimitRow(limitRows.custom, chars);
    }

    function getInstaOptions() {
      var fillerEl = document.querySelector('input[name="insta-filler"]:checked');
      var modeEl = document.querySelector('input[name="insta-mode"]:checked');
      return { filler: fillerEl ? fillerEl.value : '2800', mode: modeEl ? modeEl.value : 'blank' };
    }

    var instaCurrent = { text: '', inserted: 0, filler: '\u2800' };

    function renderInsta(text) {
      var opt = getInstaOptions();
      var res = convertInstaNewlines(text, opt);
      instaCurrent = res;
      els.instaOut.textContent = res.text;
      if (!text) {
        els.instaWarn.hidden = true;
        els.instaWarn.textContent = '';
        els.instaCopy.disabled = true;
        return;
      }
      els.instaCopy.disabled = false;
      els.instaWarn.hidden = false;
      if (res.inserted === 0) {
        els.instaWarn.className = 'callout callout-info';
        els.instaWarn.textContent = opt.mode === 'blank'
          ? '빈 줄이 없어서 채운 곳이 없어요. SNS에 줄 간격을 넣고 싶다면, 왼쪽 입력칸에서 원하는 자리에 엔터를 두 번(빈 줄) 입력해 보세요. 빈 줄마다 자동으로 채움 문자가 들어가요.'
          : '줄이 하나뿐이라 채움 문자가 필요 없어요.';
        return;
      }
      var origChars = countGraphemes(text);
      var totalChars = countGraphemes(res.text);
      var remaining = 2200 - totalChars;
      var fillerName = res.filler === '\u3164' ? 'U+3164 한글 채움' : 'U+2800 점자 빈칸';
      var over = remaining < 0
        ? '인스타 캡션 한도 2,200자를 ' + formatNumber(-remaining) + '자 초과해요!'
        : '인스타 캡션 한도 2,200자까지 ' + formatNumber(remaining) + '자 여유가 있어요.';
      els.instaWarn.className = remaining < 0 ? 'callout callout-danger' : 'callout callout-warn';
      els.instaWarn.innerHTML =
        '<strong>숨은 문자 포함 실제 글자수: ' + formatNumber(totalChars) + '자</strong> — ' +
        escapeHtml(fillerName) + ' × ' + formatNumber(res.inserted) + '개 포함 (원본 ' + formatNumber(origChars) + '자 + ' + formatNumber(res.inserted) + '자). ' +
        escapeHtml(over) + ' 채움 문자는 눈에 보이지 않아도 글자수에 포함돼요.';
    }

    function render() {
      var text = input.value;
      var stats = countTextStats(text);
      els.chars.textContent = formatNumber(stats.chars);
      els.nospace.textContent = formatNumber(stats.charsNoSpace);
      els.lines.textContent = formatNumber(stats.lines) + ' / ' + formatNumber(stats.breaks);
      els.euckr.textContent = formatNumber(stats.eucKrBytes) + ' B';
      els.utf8.textContent = formatNumber(stats.utf8Bytes) + ' B';
      els.jslen.textContent = formatNumber(stats.jsLength);

      var diff = stats.jsLength - stats.chars;
      if (diff > 0 && text.length > 0) {
        els.emojiWarn.hidden = false;
        els.emojiWarn.innerHTML = '<strong>이모지·결합 문자 감지:</strong> 이 글을 JS .length로 세면 ' + formatNumber(stats.jsLength) +
          '자지만 실제 글자수(Intl.Segmenter)는 ' + formatNumber(stats.chars) + '자 — 차이 ' + formatNumber(diff) + '. 이모지 ' + formatNumber(stats.emojis) +
          '개가 들어 있어요. 이모지 1개를 여러 글자로 세는 도구(사람인 등 일부)는 실제보다 크게 나와요.';
      } else {
        els.emojiWarn.hidden = true;
        els.emojiWarn.innerHTML = '';
      }
      renderLimits(stats.chars);
      renderInsta(text);
    }

    var draftTimer = null;
    function saveDraft(showTime) {
      try { root.localStorage.setItem(STORAGE_KEYS.draft, input.value); } catch (e) {}
      if (showTime && els.save) {
        var d = new Date();
        els.save.textContent = '초안 자동 저장됨 · ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
      }
    }

    // 이전 초안 불러오기
    try {
      var draft = root.localStorage.getItem(STORAGE_KEYS.draft);
      if (draft) {
        input.value = draft;
        els.save.textContent = '이전 초안을 불러왔어요';
      }
    } catch (e) {}

    input.addEventListener('input', function () {
      render();
      clearTimeout(draftTimer);
      draftTimer = setTimeout(function () { saveDraft(true); }, 400);
    });
    input.addEventListener('blur', function () { saveDraft(true); });
    root.addEventListener('pagehide', function () { try { root.localStorage.setItem(STORAGE_KEYS.draft, input.value); } catch (e) {} });

    if (els.customLimit) {
      els.customLimit.addEventListener('input', function () { renderLimits(countGraphemes(input.value)); });
    }
    $$('input[name="insta-filler"], input[name="insta-mode"]').forEach(function (r) {
      r.addEventListener('change', function () { renderInsta(input.value); });
    });

    els.copy.addEventListener('click', function () { copyText(input.value, '글 전체를 복사했어요!'); });
    els.clear.addEventListener('click', function () {
      if (!input.value) return;
      if (root.confirm('입력한 글을 지울까요? 자동 저장된 초안도 함께 지워져요.')) {
        input.value = '';
        try { root.localStorage.removeItem(STORAGE_KEYS.draft); } catch (e) {}
        els.save.textContent = '초안 자동 저장 켜짐';
        render();
        input.focus();
        toast('지웠어요.');
      }
    });
    els.instaCopy.addEventListener('click', function () {
      copyText(instaCurrent.text, '변환 결과를 복사했어요! 인스타에 그대로 붙여넣어 보세요.');
    });

    render();
  }

  /* ======================================================================
   * 6-2. 탭 2 — 해시태그 · 문구 보관함
   * ==================================================================== */

  function initVaultTab() {
    var tagInput = document.getElementById('tag-input');
    if (!tagInput) return;
    var els = {
      sort: document.getElementById('tag-sort'),
      summary: document.getElementById('tag-summary'),
      output: document.getElementById('tag-output'),
      status: document.getElementById('tag-status'),
      copy: document.getElementById('tag-copy'),
      groupName: document.getElementById('tag-group-name'),
      groupSave: document.getElementById('tag-group-save'),
      groupsCount: document.getElementById('tag-groups-count'),
      groupsList: document.getElementById('tag-groups-list'),
      groupsEmpty: document.getElementById('tag-groups-empty'),
      phraseDefault: document.getElementById('phrase-default-list'),
      phraseLabel: document.getElementById('phrase-label'),
      phraseText: document.getElementById('phrase-text'),
      phraseAdd: document.getElementById('phrase-add'),
      userCount: document.getElementById('phrase-user-count'),
      userList: document.getElementById('phrase-user-list'),
      userEmpty: document.getElementById('phrase-user-empty')
    };

    /* --- 해시태그 --- */
    var tagState = { tags: [] };

    function updateTags() {
      var parsed = parseHashtags(tagInput.value);
      var sorted = sortHashtags(parsed.tags, els.sort.value);
      tagState = { tags: sorted, rawCount: parsed.rawCount, removed: parsed.removed };
      els.output.innerHTML = sorted.map(function (t) {
        return '<span class="hashtag-chip">' + escapeHtml(t) + '</span>';
      }).join('');
      if (parsed.rawCount === 0) {
        els.summary.textContent = '해시태그를 입력하면 여기에 정리 결과가 나와요.';
      } else {
        els.summary.textContent = '입력 ' + formatNumber(parsed.rawCount) + '개 → 중복 ' + formatNumber(parsed.removed) + '개 제거 → 최종 ' + formatNumber(sorted.length) + '개';
      }
      var st = hashtagStatus(sorted.length);
      els.status.className = 'status-line ' + (st.level === 'empty' ? '' : st.level);
      els.status.textContent = st.message;
      els.copy.disabled = sorted.length === 0;
    }

    tagInput.addEventListener('input', updateTags);
    els.sort.addEventListener('change', updateTags);
    els.copy.addEventListener('click', function () {
      copyText(tagState.tags.join(' '), tagState.tags.length + '개 해시태그를 복사했어요!');
    });

    function loadGroups() {
      var raw = readJson(STORAGE_KEYS.tagGroups, []);
      if (!Array.isArray(raw)) return [];
      return raw.filter(function (g) { return g && typeof g.name === 'string' && Array.isArray(g.tags); });
    }
    function saveGroups(list) { return writeJson(STORAGE_KEYS.tagGroups, list); }

    function renderGroups() {
      var list = loadGroups();
      els.groupsCount.textContent = String(list.length);
      els.groupsEmpty.hidden = list.length > 0;
      els.groupsList.innerHTML = list.map(function (g) {
        var id = escapeHtml(g.id);
        return '<li class="preset-item">' +
          '<div class="preset-item-main"><span class="preset-item-name">' + escapeHtml(g.name) + ' <small class="hint-inline">' + g.tags.length + '개</small></span>' +
          '<span class="preset-item-meta">' + escapeHtml(g.tags.join(' ')) + '</span></div>' +
          '<div class="preset-item-actions">' +
          '<button type="button" class="btn btn-mini" data-group-load="' + id + '">불러오기</button>' +
          '<button type="button" class="btn btn-mini" data-group-copy="' + id + '">복사</button>' +
          '<button type="button" class="btn btn-mini" data-group-del="' + id + '" aria-label="묶음 삭제">✕</button>' +
          '</div></li>';
      }).join('');
    }

    els.groupSave.addEventListener('click', function () {
      if (!tagState.tags.length) {
        toast('먼저 해시태그를 입력해 주세요.');
        tagInput.focus();
        return;
      }
      var name = (els.groupName.value || '').trim() || ('묶음 ' + (loadGroups().length + 1));
      var list = loadGroups();
      var existing = list.filter(function (g) { return g.name === name; })[0];
      if (existing) {
        existing.tags = tagState.tags.slice();
        existing.savedAt = new Date().toISOString();
        toast('같은 이름의 묶음을 새 내용으로 바꿨어요.');
      } else {
        list.push({ id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name, tags: tagState.tags.slice(), savedAt: new Date().toISOString() });
        toast('「' + name + '」 묶음을 저장했어요. (이 브라우저에만 저장)');
      }
      saveGroups(list);
      els.groupName.value = '';
      renderGroups();
    });

    els.groupsList.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      var list = loadGroups();
      var loadId = btn.getAttribute('data-group-load');
      var copyId = btn.getAttribute('data-group-copy');
      var delId = btn.getAttribute('data-group-del');
      var g;
      if (loadId) {
        g = list.filter(function (x) { return x.id === loadId; })[0];
        if (!g) return;
        tagInput.value = g.tags.join(' ');
        updateTags();
        toast('「' + g.name + '」 묶음을 불러왔어요.');
        tagInput.scrollIntoView({ block: 'center', behavior: 'smooth' });
      } else if (copyId) {
        g = list.filter(function (x) { return x.id === copyId; })[0];
        if (g) copyText(g.tags.join(' '), '「' + g.name + '」 해시태그를 복사했어요!');
      } else if (delId) {
        g = list.filter(function (x) { return x.id === delId; })[0];
        if (!g) return;
        if (root.confirm('「' + g.name + '」 묶음을 삭제할까요?')) {
          saveGroups(list.filter(function (x) { return x.id !== delId; }));
          renderGroups();
          toast('묶음을 삭제했어요.');
        }
      }
    });

    updateTags();
    renderGroups();

    /* --- 대가성 기본 문구 --- */
    els.phraseDefault.innerHTML = DEFAULT_PHRASES.map(function (p) {
      return '<li class="phrase-item">' +
        '<div class="phrase-item-head"><span class="phrase-badge">' + escapeHtml(p.badge) + '</span><span class="phrase-item-label">' + escapeHtml(p.label) + '</span></div>' +
        '<p class="phrase-item-text">' + escapeHtml(p.text) + '</p>' +
        '<div class="phrase-item-actions"><button type="button" class="btn btn-soft btn-small" data-phrase-copy="' + escapeHtml(p.id) + '">복사</button></div>' +
        '</li>';
    }).join('');

    els.phraseDefault.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-phrase-copy]');
      if (!btn) return;
      var id = btn.getAttribute('data-phrase-copy');
      var p = DEFAULT_PHRASES.filter(function (x) { return x.id === id; })[0];
      if (p) copyText(p.text, '문구를 복사했어요. ○○ 부분만 바꿔 붙여넣으세요!');
    });

    /* --- 내 문구 프리셋 (localStorage) --- */
    function loadPhrases() {
      var raw = readJson(STORAGE_KEYS.phrases, []);
      if (!Array.isArray(raw)) return [];
      return raw.filter(function (p) { return p && typeof p.text === 'string'; });
    }
    function savePhrases(list) { return writeJson(STORAGE_KEYS.phrases, list); }

    function renderPhrases() {
      var list = loadPhrases();
      els.userCount.textContent = String(list.length);
      els.userEmpty.hidden = list.length > 0;
      els.userList.innerHTML = list.map(function (p) {
        var id = escapeHtml(p.id);
        return '<li class="phrase-item">' +
          '<div class="phrase-item-head"><span class="phrase-badge user">내 프리셋</span><span class="phrase-item-label">' + escapeHtml(p.label || '내 문구') + '</span></div>' +
          '<p class="phrase-item-text">' + escapeHtml(p.text) + '</p>' +
          '<div class="phrase-item-actions">' +
          '<button type="button" class="btn btn-soft btn-small" data-user-copy="' + id + '">복사</button>' +
          '<button type="button" class="btn btn-ghost btn-small" data-user-del="' + id + '">삭제</button>' +
          '</div></li>';
      }).join('');
    }

    els.phraseAdd.addEventListener('click', function () {
      var text = (els.phraseText.value || '').trim();
      if (!text) {
        toast('문구 내용을 입력해 주세요.');
        els.phraseText.focus();
        return;
      }
      var label = (els.phraseLabel.value || '').trim() || '내 문구';
      var list = loadPhrases();
      list.unshift({ id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), label: label, text: text, createdAt: new Date().toISOString() });
      if (savePhrases(list)) {
        els.phraseLabel.value = '';
        els.phraseText.value = '';
        renderPhrases();
        toast('프리셋을 추가했어요. (이 브라우저에만 저장)');
      } else {
        toast('저장 공간이 부족하거나 브라우저가 저장을 막았어요.');
      }
    });

    els.userList.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      var list = loadPhrases();
      var copyId = btn.getAttribute('data-user-copy');
      var delId = btn.getAttribute('data-user-del');
      if (copyId) {
        var p = list.filter(function (x) { return x.id === copyId; })[0];
        if (p) copyText(p.text, '프리셋 문구를 복사했어요!');
      } else if (delId) {
        if (root.confirm('이 프리셋을 삭제할까요?')) {
          savePhrases(list.filter(function (x) { return x.id !== delId; }));
          renderPhrases();
          toast('프리셋을 삭제했어요.');
        }
      }
    });

    renderPhrases();
  }

  /* ======================================================================
   * 6-3. 탭 3 — 인스타 캐러셀 분할
   * ==================================================================== */

  function initCarouselTab() {
    var fileInput = document.getElementById('carousel-file');
    if (!fileInput) return;
    var els = {
      drop: document.getElementById('carousel-drop'),
      pick: document.getElementById('carousel-pick'),
      fileinfo: document.getElementById('carousel-fileinfo'),
      direction: document.getElementById('carousel-direction'),
      count: document.getElementById('carousel-count'),
      countVal: document.getElementById('carousel-count-val'),
      fitBtn: document.getElementById('carousel-fit-btn'),
      bgCustom: document.getElementById('carousel-bg-custom'),
      bgRow: document.getElementById('carousel-bg-row'),
      quality: document.getElementById('carousel-quality'),
      qualityVal: document.getElementById('carousel-quality-val'),
      qualityWrap: document.getElementById('carousel-quality-wrap'),
      format: document.getElementById('carousel-format'),
      prefix: document.getElementById('carousel-prefix'),
      zip: document.getElementById('carousel-zip'),
      clear: document.getElementById('carousel-clear'),
      strip: document.getElementById('carousel-strip'),
      stripEmpty: document.getElementById('carousel-strip-empty'),
      meta: document.getElementById('carousel-meta')
    };

    var sourceImage = null;
    var srcW = 0;
    var srcH = 0;
    var srcName = '';
    var srcSize = 0;
    var busy = false;
    var rafId = 0;

    function getRatioKey() {
      var r = document.querySelector('input[name="carousel-ratio"]:checked');
      return r ? r.value : '4:5';
    }
    function getFit() {
      var r = document.querySelector('input[name="carousel-fit"]:checked');
      return r ? r.value : 'cover';
    }
    function getBg() {
      var r = document.querySelector('input[name="carousel-bg"]:checked');
      var v = r ? r.value : '#ffffff';
      return v === 'custom' ? (els.bgCustom.value || '#ffffff') : v;
    }
    function getOpts() {
      var ratioKey = getRatioKey();
      var size = CAROUSEL_RATIOS[ratioKey] || CAROUSEL_RATIOS['4:5'];
      var dirPref = els.direction.value;
      var mode = dirPref;
      if (dirPref === 'auto' || (dirPref !== 'horizontal' && dirPref !== 'vertical')) {
        mode = (srcW && srcH && (srcW / srcH) > (size.w / size.h)) ? 'horizontal' : 'vertical';
      }
      var n = Math.min(10, Math.max(2, Math.floor(Number(els.count.value) || 2)));
      var fmt = els.format.value;
      var q = Math.min(100, Math.max(40, Number(els.quality.value) || 90)) / 100;
      var prefix = sanitizeStem(els.prefix.value) || 'carousel';
      return { ratioKey: ratioKey, W: size.w, H: size.h, mode: mode, n: n, fit: getFit(), bg: getBg(), format: fmt, quality: q, prefix: prefix };
    }

    function renderPreview() {
      var opts = getOpts();
      els.countVal.textContent = opts.n + '장';
      els.qualityWrap.hidden = opts.format === 'png';
      els.qualityVal.textContent = Math.round(opts.quality * 100) + '%';
      els.quality.disabled = opts.format === 'png';

      if (!sourceImage) {
        els.strip.innerHTML = '';
        els.stripEmpty.hidden = false;
        els.zip.disabled = true;
        els.fitBtn.disabled = true;
        els.fitBtn.textContent = '비율에 딱 맞는 장 수 계산';
        els.meta.textContent = '이미지를 올리면 슬라이드가 여기에 보여요';
        els.fileinfo.textContent = '';
        return;
      }
      els.zip.disabled = busy;
      els.fitBtn.disabled = false;

      var slices = computeImageSlices(srcW, srcH, opts.mode, opts.n);
      var thumbW = 240;
      var thumbH = Math.max(1, Math.round(thumbW * opts.H / opts.W));
      var bgForThumb = (opts.fit === 'contain' || opts.format === 'jpg') ? opts.bg : null;
      var frag = document.createDocumentFragment();

      slices.forEach(function (slice, i) {
        var fig = document.createElement('figure');
        fig.className = 'slide-thumb';
        var badge = document.createElement('span');
        badge.className = 'slide-num';
        badge.textContent = pad2(i + 1);
        var canvas = document.createElement('canvas');
        canvas.width = thumbW;
        canvas.height = thumbH;
        drawSlice(canvas.getContext('2d'), sourceImage, slice, thumbW, thumbH, opts.fit, bgForThumb);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-mini';
        btn.textContent = '저장';
        btn.setAttribute('data-slide', String(i));
        fig.appendChild(badge);
        fig.appendChild(canvas);
        fig.appendChild(btn);
        frag.appendChild(fig);
      });

      els.strip.innerHTML = '';
      els.strip.appendChild(frag);
      els.stripEmpty.hidden = true;

      var dirLabel = opts.mode === 'horizontal' ? '가로(좌→우) 분할' : '세로(위→아래) 분할';
      els.meta.textContent = '슬라이드 ' + opts.W + '×' + opts.H + 'px · ' + opts.n + '장 · ' + dirLabel + ' · ' + describeFit(slices[0], opts);
      els.fileinfo.textContent = srcName + ' · ' + srcW + '×' + srcH + 'px · ' + formatBytes(srcSize);

      var sug = fitCountFor(srcW, srcH, opts.mode, opts.W, opts.H);
      var sugClamped = Math.min(10, Math.max(2, sug));
      els.fitBtn.textContent = '비율에 딱 맞는 장 수: ' + sug + '장 적용' + (sug !== sugClamped ? ' (최대 10장으로 맞춤)' : '');
      els.fitBtn.setAttribute('data-count', String(sugClamped));
    }

    function schedulePreview() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(function () {
        rafId = 0;
        renderPreview();
      });
    }

    function handleFile(file) {
      if (!file) return;
      var looksHeic = /\.(heic|heif)$/i.test(file.name) || /image\/(heic|heif)/i.test(file.type);
      if (looksHeic) {
        toast('HEIC 파일은 브라우저가 열지 못해요. 설정 → 카메라 → 포맷 → 높은 호환성, 또는 JPG로 변환 후 올려 주세요.');
        return;
      }
      if (!/^image\//.test(file.type) && !/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name)) {
        toast('이미지 파일(PNG·JPG·WebP)을 올려 주세요.');
        return;
      }
      loadImageFile(file).then(function (res) {
        if (sourceImage && sourceImage._objectUrl) {
          try { URL.revokeObjectURL(sourceImage._objectUrl); } catch (e) {}
        }
        res.image._objectUrl = res.url;
        sourceImage = res.image;
        srcW = res.image.naturalWidth || res.image.width;
        srcH = res.image.naturalHeight || res.image.height;
        srcName = file.name;
        srcSize = file.size;
        // 비율에 딱 맞는 장 수를 기본값으로
        var o = getOpts();
        var sug = fitCountFor(srcW, srcH, o.mode, o.W, o.H);
        els.count.value = String(Math.min(10, Math.max(2, sug)));
        renderPreview();
        toast('이미지를 불러왔어요. ' + srcW + '×' + srcH + 'px');
      }).catch(function () {
        toast('이미지를 열 수 없어요. HEIC라면 설정 → 카메라 → 포맷 → 높은 호환성, 또는 JPG로 변환 후 올려 주세요.');
      });
    }

    function renderSlideCanvas(index, opts) {
      var slices = computeImageSlices(srcW, srcH, opts.mode, opts.n);
      var canvas = document.createElement('canvas');
      canvas.width = opts.W;
      canvas.height = opts.H;
      var bgColor = (opts.fit === 'contain' || opts.format === 'jpg') ? opts.bg : null;
      drawSlice(canvas.getContext('2d'), sourceImage, slices[index], opts.W, opts.H, opts.fit, bgColor);
      return canvas;
    }

    function canvasToBlob(canvas, format, quality) {
      var mime = format === 'jpg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
      return new Promise(function (resolve, reject) {
        canvas.toBlob(function (blob) {
          if (blob) resolve(blob);
          else reject(new Error('이미지를 변환하지 못했어요.'));
        }, mime, format === 'png' ? undefined : quality);
      });
    }

    function downloadSlide(index) {
      if (!sourceImage || busy) return;
      var opts = getOpts();
      canvasToBlob(renderSlideCanvas(index, opts), opts.format, opts.quality).then(function (blob) {
        var ext = extFromBlob(blob, opts.format);
        if (opts.format === 'webp' && ext !== 'webp') toast('이 브라우저는 WebP 저장을 지원하지 않아 PNG로 저장했어요.');
        downloadBlob(opts.prefix + '_' + pad2(index + 1) + '.' + ext, blob);
        toast((index + 1) + '번 슬라이드를 저장했어요.');
      }).catch(function () { toast('슬라이드 저장에 실패했어요.'); });
    }

    function downloadAllZip() {
      if (!sourceImage || busy) return;
      busy = true;
      var originalText = els.zip.textContent;
      els.zip.disabled = true;
      els.zip.textContent = 'ZIP 만드는 중…';
      var opts = getOpts();
      var zip = new ZipBuilder();

      var chain = Promise.resolve();
      for (var i = 0; i < opts.n; i++) {
        (function (index) {
          chain = chain.then(function () {
            els.meta.textContent = '슬라이드 ' + (index + 1) + ' / ' + opts.n + ' 만드는 중…';
            return new Promise(function (r) { setTimeout(r, 0); });
          }).then(function () {
            return canvasToBlob(renderSlideCanvas(index, opts), opts.format, opts.quality);
          }).then(function (blob) {
            var ext = extFromBlob(blob, opts.format);
            return blob.arrayBuffer().then(function (buf) {
              zip.add(opts.prefix + '_' + pad2(index + 1) + '.' + ext, new Uint8Array(buf));
            });
          });
        })(i);
      }

      chain.then(function () {
        downloadBlob(opts.prefix + '_' + opts.n + '장.zip', zip.buildBlob());
        toast(opts.n + '장 ZIP 파일을 만들었어요!');
      }).catch(function (err) {
        console.error(err);
        toast('ZIP 저장 중 문제가 생겼어요: ' + (err && err.message ? err.message : '알 수 없는 오류'));
      }).then(function () {
        busy = false;
        els.zip.textContent = originalText;
        renderPreview();
      });
    }

    /* 이벤트 */
    bindDropzone(els.drop, fileInput, els.pick, function (files) { handleFile(files[0]); }, false);
    $$('input[name="carousel-ratio"], input[name="carousel-fit"], input[name="carousel-bg"]').forEach(function (r) {
      r.addEventListener('change', schedulePreview);
    });
    els.direction.addEventListener('change', schedulePreview);
    els.count.addEventListener('input', schedulePreview);
    els.bgCustom.addEventListener('input', schedulePreview);
    els.format.addEventListener('change', schedulePreview);
    els.quality.addEventListener('input', function () {
      els.qualityVal.textContent = Math.round((Number(els.quality.value) || 90)) + '%';
    });
    els.fitBtn.addEventListener('click', function () {
      var n = els.fitBtn.getAttribute('data-count');
      if (!n) return;
      els.count.value = n;
      renderPreview();
    });
    els.strip.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-slide]');
      if (btn) downloadSlide(Number(btn.getAttribute('data-slide')));
    });
    els.zip.addEventListener('click', downloadAllZip);
    els.clear.addEventListener('click', function () {
      if (!sourceImage) return;
      try { URL.revokeObjectURL(sourceImage._objectUrl); } catch (e) {}
      sourceImage = null;
      srcW = 0;
      srcH = 0;
      srcName = '';
      srcSize = 0;
      renderPreview();
      toast('이미지를 뺐어요.');
    });

    renderPreview();
  }

  /* ======================================================================
   * 6-4. 탭 4 — 이미지 압축 · 변환
   * ==================================================================== */

  function initCompressTab() {
    var fileInput = document.getElementById('compress-file');
    if (!fileInput) return;
    var els = {
      drop: document.getElementById('compress-drop'),
      pick: document.getElementById('compress-pick'),
      quality: document.getElementById('compress-quality'),
      qualityVal: document.getElementById('compress-quality-val'),
      qualityWrap: document.getElementById('compress-quality-wrap'),
      max: document.getElementById('compress-max'),
      count: document.getElementById('compress-count'),
      summary: document.getElementById('compress-summary'),
      list: document.getElementById('compress-list'),
      empty: document.getElementById('compress-empty'),
      zip: document.getElementById('compress-zip'),
      clear: document.getElementById('compress-clear')
    };
    var state = { items: [], seq: 0 };
    var working = false;
    var pending = false;

    function getFormat() {
      var f = document.querySelector('input[name="compress-format"]:checked');
      return f ? f.value : 'webp';
    }
    function getOpts() {
      return {
        format: getFormat(),
        quality: Math.min(100, Math.max(40, Number(els.quality.value) || 80)) / 100,
        maxSide: Number(els.max.value) || 0
      };
    }
    function refreshQualityUi() {
      var opts = getOpts();
      els.qualityVal.textContent = Math.round(opts.quality * 100) + '%';
      els.qualityWrap.hidden = opts.format === 'png';
    }

    function encodeImage(image, srcW, srcH, opts) {
      var scale = 1;
      if (opts.maxSide > 0 && Math.max(srcW, srcH) > opts.maxSide) scale = opts.maxSide / Math.max(srcW, srcH);
      var w = Math.max(1, Math.round(srcW * scale));
      var h = Math.max(1, Math.round(srcH * scale));
      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d');
      if (opts.format === 'jpg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, w, h);
      var mime = opts.format === 'jpg' ? 'image/jpeg' : opts.format === 'webp' ? 'image/webp' : 'image/png';
      return new Promise(function (resolve, reject) {
        canvas.toBlob(function (blob) {
          if (blob) resolve({ blob: blob, w: w, h: h });
          else reject(new Error('변환 실패'));
        }, mime, opts.format === 'png' ? undefined : opts.quality);
      });
    }

    function deltaHtml(origSize, outSize) {
      if (!origSize) return '';
      var pct = Math.round((1 - outSize / origSize) * 100);
      if (pct > 0) return '<b class="delta ok">−' + pct + '%</b>';
      if (pct === 0) return '<b class="delta">±0%</b>';
      return '<b class="delta warn">+' + Math.abs(pct) + '% 커짐</b>';
    }

    function renderList() {
      var items = state.items;
      els.count.textContent = String(items.length);
      els.empty.hidden = items.length > 0;
      els.clear.disabled = items.length === 0;
      var withOut = items.filter(function (it) { return it.outBlob; });
      els.zip.disabled = withOut.length === 0 || working;

      if (!items.length) {
        els.summary.textContent = '아직 변환한 이미지가 없어요.';
      } else if (working) {
        els.summary.textContent = '변환 중…';
      } else if (withOut.length) {
        var totO = 0, totN = 0;
        withOut.forEach(function (it) { totO += it.origSize; totN += it.outSize; });
        var saved = totO > 0 ? Math.round((1 - totN / totO) * 100) : 0;
        els.summary.textContent = withOut.length + '장 · 원본 ' + formatBytes(totO) + ' → ' + formatBytes(totN) + ' (' +
          (saved >= 0 ? saved + '% 절감' : Math.abs(saved) + '% 증가') + ')';
      } else {
        els.summary.textContent = items.length + '장 · 변환 결과 없음';
      }

      els.list.innerHTML = items.map(function (it) {
        var id = String(it.id);
        if (it.status === 'error') {
          return '<li class="img-item">' +
            '<div class="img-info"><strong class="img-name">' + escapeHtml(it.name) + '</strong>' +
            '<span class="img-dims">' + escapeHtml(it.error || '변환하지 못했어요.') + '</span></div>' +
            '<div class="img-actions"><button type="button" class="btn btn-mini" data-remove="' + id + '" aria-label="목록에서 삭제">✕</button></div></li>';
        }
        if (!it.outBlob) {
          return '<li class="img-item">' +
            '<div class="img-info"><strong class="img-name">' + escapeHtml(it.name) + '</strong>' +
            '<span class="img-dims">' + (it.origW ? it.origW + '×' + it.origH + ' · ' + formatBytes(it.origSize) : formatBytes(it.origSize)) + ' · 변환 중…</span></div>' +
            '<div class="img-actions"><button type="button" class="btn btn-mini" data-remove="' + id + '" aria-label="목록에서 삭제">✕</button></div></li>';
        }
        return '<li class="img-item">' +
          '<img class="img-thumb" src="' + escapeHtml(it.url) + '" alt="" loading="lazy">' +
          '<div class="img-info"><strong class="img-name" title="' + escapeHtml(it.name) + '">' + escapeHtml(it.name) + '</strong>' +
          '<span class="img-dims">' + it.origW + '×' + it.origH + ' → ' + it.outW + '×' + it.outH + '</span>' +
          '<span class="img-sizes">' + formatBytes(it.origSize) + ' → ' + formatBytes(it.outSize) + ' ' + deltaHtml(it.origSize, it.outSize) + '</span></div>' +
          '<div class="img-actions">' +
          '<button type="button" class="btn btn-soft btn-mini" data-save="' + id + '">저장</button>' +
          '<button type="button" class="btn btn-mini" data-remove="' + id + '" aria-label="목록에서 삭제">✕</button>' +
          '</div></li>';
      }).join('');
    }

    function processAll() {
      if (working) { pending = true; return; }
      working = true;
      els.summary.textContent = '변환 중…';
      var run = function () {
        var opts = getOpts();
        var targets = state.items.filter(function (it) { return it.image; });
        var idx = 0;
        var step = function () {
          if (idx >= targets.length) {
            if (pending) {
              pending = false;
              return run();
            }
            working = false;
            renderList();
            return Promise.resolve();
          }
          var it = targets[idx++];
          els.summary.textContent = '변환 중… (' + idx + ' / ' + targets.length + ')';
          return new Promise(function (r) { setTimeout(r, 0); }).then(function () {
            return encodeImage(it.image, it.origW, it.origH, opts);
          }).then(function (out) {
            it.outBlob = out.blob;
            it.outSize = out.blob.size;
            it.outW = out.w;
            it.outH = out.h;
            it.status = 'done';
            it.error = '';
          }).catch(function () {
            it.status = 'error';
            it.error = '변환 중 문제가 생겼어요.';
          }).then(step);
        };
        return step();
      };
      return run();
    }

    function addFiles(fileList) {
      var files = Array.prototype.slice.call(fileList || []);
      if (!files.length) return;
      var loaded = files.map(function (file) {
        var it = {
          id: ++state.seq, file: file, name: file.name, url: '', origW: 0, origH: 0, origSize: file.size,
          image: null, outBlob: null, outSize: 0, outW: 0, outH: 0, status: 'pending', error: ''
        };
        state.items.push(it);
        var looksHeic = /\.(heic|heif)$/i.test(file.name) || /image\/(heic|heif)/i.test(file.type);
        if (looksHeic) {
          it.status = 'error';
          it.error = 'HEIC는 브라우저가 열지 못해요. JPG로 변환 후 올려 주세요.';
          return Promise.resolve();
        }
        if (!/^image\//.test(file.type) && !/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name)) {
          it.status = 'error';
          it.error = '이미지 파일이 아니에요.';
          return Promise.resolve();
        }
        return loadImageFile(file).then(function (res) {
          it.url = res.url;
          it.image = res.image;
          it.origW = res.image.naturalWidth || res.image.width;
          it.origH = res.image.naturalHeight || res.image.height;
        }).catch(function () {
          it.status = 'error';
          it.error = '이 파일은 열 수 없어요. (HEIC·손상된 파일)';
        });
      });
      renderList();
      Promise.all(loaded).then(function () { return processAll(); });
    }

    els.list.addEventListener('click', function (e) {
      var saveBtn = e.target.closest('[data-save]');
      if (saveBtn) {
        var it = state.items.filter(function (x) { return x.id === Number(saveBtn.getAttribute('data-save')); })[0];
        if (it && it.outBlob) {
          var ext = extFromBlob(it.outBlob, 'png');
          var base = it.name.replace(/\.[^.]+$/, '') || 'image';
          downloadBlob(base + '.' + ext, it.outBlob);
          toast('저장했어요: ' + base + '.' + ext);
        }
        return;
      }
      var remBtn = e.target.closest('[data-remove]');
      if (remBtn) {
        var rid = Number(remBtn.getAttribute('data-remove'));
        state.items = state.items.filter(function (x) {
          if (x.id === rid) {
            if (x.url) { try { URL.revokeObjectURL(x.url); } catch (err) {} }
            return false;
          }
          return true;
        });
        renderList();
        processAll();
      }
    });

    els.zip.addEventListener('click', function () {
      var items = state.items.filter(function (it) { return it.outBlob; });
      if (!items.length || working) return;
      var originalText = els.zip.textContent;
      els.zip.disabled = true;
      els.zip.textContent = 'ZIP 만드는 중…';
      var zip = new ZipBuilder();
      var used = {};
      var chain = Promise.resolve();
      items.forEach(function (it) {
        chain = chain.then(function () {
          var ext = extFromBlob(it.outBlob, 'png');
          var base = it.name.replace(/\.[^.]+$/, '') || 'image';
          var name = base + '.' + ext;
          var k = 2;
          while (used[name.toLowerCase()]) { name = base + '_' + k + '.' + ext; k++; }
          used[name.toLowerCase()] = true;
          return it.outBlob.arrayBuffer().then(function (buf) {
            zip.add(name, new Uint8Array(buf));
          });
        });
      });
      chain.then(function () {
        downloadBlob('크리툴_이미지_' + items.length + '장.zip', zip.buildBlob());
        toast(items.length + '장 ZIP 파일을 만들었어요!');
      }).catch(function () {
        toast('ZIP 저장 중 문제가 생겼어요.');
      }).then(function () {
        els.zip.textContent = originalText;
        renderList();
      });
    });

    els.clear.addEventListener('click', function () {
      if (!state.items.length) return;
      if (!root.confirm('목록을 비울까요? 변환 결과도 함께 사라져요. (원본 파일은 그대로예요)')) return;
      state.items.forEach(function (it) { if (it.url) { try { URL.revokeObjectURL(it.url); } catch (e) {} } });
      state.items = [];
      renderList();
    });

    $$('input[name="compress-format"]').forEach(function (r) {
      r.addEventListener('change', function () { refreshQualityUi(); processAll(); });
    });
    els.quality.addEventListener('input', refreshQualityUi);
    els.quality.addEventListener('change', function () { processAll(); });
    els.max.addEventListener('change', function () { processAll(); });

    bindDropzone(els.drop, fileInput, els.pick, addFiles, true);
    refreshQualityUi();
    renderList();
  }

  /* ======================================================================
   * 6-5. 탭 5 — 원고료 세금 · 2.2% · 3.3% · 8.8% 계산기 + 정산 리스트
   * ==================================================================== */

  function initTaxTab() {
    var amountInput = document.getElementById('tax-amount');
    if (!amountInput) return;
    var els = {
      amountLabel: document.getElementById('tax-amount-label'),
      modeHint: document.getElementById('tax-mode-hint'),
      rateBlock: document.getElementById('tax-rate-block'),
      result: document.getElementById('tax-result'),
      title: document.getElementById('tax-title'),
      date: document.getElementById('tax-date'),
      add: document.getElementById('tax-add'),
      prev: document.getElementById('settle-prev'),
      next: document.getElementById('settle-next'),
      today: document.getElementById('settle-today'),
      monthLabel: document.getElementById('settle-month-label'),
      list: document.getElementById('settle-list'),
      empty: document.getElementById('settle-empty'),
      totals: document.getElementById('settle-totals'),
      csv: document.getElementById('settle-csv')
    };

    var state = {
      month: currentMonthKey(),
      items: loadSettlements()
    };
    var currentResult = null;
    var currentList = [];

    function loadSettlements() {
      var raw = readJson(STORAGE_KEYS.settlements, []);
      if (!Array.isArray(raw)) return [];
      return raw.filter(function (it) {
        return it && typeof it === 'object' && typeof it.id === 'string' && isFinite(Number(it.gross));
      }).map(function (it) {
        var type = it.type === 'other' ? 'other' : 'business';
        return {
          id: it.id,
          date: String(it.date || ''),
          title: String(it.title || ''),
          type: type,
          // 예전에 저장된 사업소득 항목(rate 없음)은 3.3%로 계산된 값이라 standard 로 둔다
          rate: type === 'other' ? '' : (it.rate === 'reduced' ? 'reduced' : 'standard'),
          gross: Number(it.gross) || 0,
          incomeTax: Number(it.incomeTax) || 0,
          localTax: Number(it.localTax) || 0,
          totalTax: Number(it.totalTax) || 0,
          net: Number(it.net) || 0,
          createdAt: String(it.createdAt || '')
        };
      });
    }
    function saveSettlements() { writeJson(STORAGE_KEYS.settlements, state.items); }

    function getType() {
      var r = document.querySelector('input[name="tax-type"]:checked');
      return r && r.value === 'other' ? 'other' : 'business';
    }
    function getRate() {
      var r = document.querySelector('input[name="tax-rate"]:checked');
      return r && r.value === 'standard' ? 'standard' : 'reduced';
    }
    function getDirection() {
      var r = document.querySelector('input[name="tax-direction"]:checked');
      return r && r.value === 'toGross' ? 'toGross' : 'toNet';
    }

    function updateRateVisibility() {
      if (els.rateBlock) els.rateBlock.hidden = getType() === 'other';
    }

    function updateLabels() {
      var dir = getDirection();
      els.amountLabel.textContent = dir === 'toGross' ? '받고 싶은 실수령액 (원)' : '세전 지급액 (원)';
      els.modeHint.textContent = dir === 'toGross'
        ? '실수령액을 넣으면, 그 금액을 받기 위한 세전 지급액을 역산해요.'
        : '지급받는 금액을 넣으면 소득세·지방소득세를 떼고 실제로 받는 금액을 계산해요.';
    }

    function row(label, value, sign) {
      var neg = sign === '−';
      return '<div class="result-row' + (neg ? ' is-minus' : '') + '"><span>' + escapeHtml(label) + '</span><strong>' +
        (neg ? '− ' : '') + formatNumber(value) + '원</strong></div>';
    }

    function renderTaxResult() {
      var type = getType();
      var rateId = getRate();
      var rate = businessRateOf(rateId);
      var direction = getDirection();
      var amount = toAmount(amountInput.value);
      if (amount <= 0) {
        els.result.innerHTML = '<p class="result-empty">금액을 입력하면 세금과 실수령액이 여기에 표시돼요.</p>';
        currentResult = null;
        els.add.disabled = true;
        return;
      }
      var res = direction === 'toNet' ? computeIncome(type, amount, rateId) : grossFromNet(type, amount, rateId);
      currentResult = res;
      els.add.disabled = res.gross <= 0;

      var rows = [];
      if (direction === 'toNet') {
        rows.push(row('세전 지급액 (총액)', res.gross));
      } else {
        rows.push(row('목표 실수령액', amount));
        rows.push(row('세전 지급액 (역산)', res.gross));
      }
      if (type === 'other') {
        rows.push(row('필요경비 (60%)', res.expense, '−'));
        rows.push(row('기타소득금액 (과세표준)', res.taxable));
      }
      rows.push(row(type === 'other' ? '소득세 (20%)' : '소득세 (' + rate.incomePct + '%)', res.incomeTax, '−'));
      rows.push(row('지방소득세 (소득세의 10%)', res.localTax, '−'));
      rows.push(row('원천징수 합계', res.totalTax, '−'));

      var html = '<div class="result-rows">' + rows.join('') + '</div>';
      html += '<div class="result-net' + (res.exempt ? ' is-exempt' : '') + '"><span>' + (res.exempt ? '비과세 · 실수령액' : '실수령액') + '</span><strong>' +
        formatNumber(res.net) + '원</strong></div>';

      if (res.exempt) {
        html += '<div class="callout callout-warn">과세최저한 비과세 — 건별 기타소득금액이 5만 원 이하(지급액 12만 5,000원 이하)라 소득세를 떼지 않아요. 그래서 실수령액 = 지급액이에요.</div>';
      }
      if (direction === 'toGross' && res.net !== amount) {
        html += '<p class="result-note">10원 미만 절사와 반올림 때문에 목표 실수령액과 ' + formatNumber(Math.abs(res.net - amount)) + '원 차이 날 수 있어요.</p>';
      }
      html += '<p class="result-note">' + (type === 'other'
        ? '기타소득 8.8% = 과세표준(지급액 × 40%) × 20% 소득세 + 그 10% 지방소득세 · 10원 미만 절사'
        : '사업소득 ' + rate.rateText + ' = 지급액 × ' + rate.incomePct + '% 소득세 + 그 10% 지방소득세 · 10원 미만 절사' +
          (rate.id === 'reduced' ? ' · 2027.1.1 이후 지급분 기준' : ' · 2026년 지급분·예외 직군 기준')) + '</p>';
      els.result.innerHTML = html;
    }

    amountInput.addEventListener('input', function () {
      var digits = amountInput.value.replace(/[^\d]/g, '').slice(0, 12);
      var next = digits ? formatNumber(Number(digits)) : '';
      if (amountInput.value !== next) amountInput.value = next;
      renderTaxResult();
    });
    $$('input[name="tax-type"], input[name="tax-rate"], input[name="tax-direction"]').forEach(function (r) {
      r.addEventListener('change', function () { updateRateVisibility(); updateLabels(); renderTaxResult(); });
    });
    $$('.quick-amounts .chip-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        // 방향과 상관없이 입력칸(세전 금액 또는 목표 실수령액)에 그대로 채운다
        amountInput.value = formatNumber(Number(btn.getAttribute('data-amount')) || 0);
        renderTaxResult();
      });
    });

    els.add.addEventListener('click', function () {
      if (!currentResult || currentResult.gross <= 0) {
        toast('금액을 먼저 입력해 주세요.');
        amountInput.focus();
        return;
      }
      var res = currentResult;
      var date = els.date.value || toISODate(new Date());
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) date = toISODate(new Date());
      var title = (els.title.value || '').trim() || (res.type === 'other' ? '기타소득 원고료' : '사업소득 원고료');
      var item = {
        id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        date: date,
        title: title,
        type: res.type,
        rate: res.type === 'other' ? '' : res.rate,
        gross: res.gross,
        incomeTax: res.incomeTax,
        localTax: res.localTax,
        totalTax: res.totalTax,
        net: res.net,
        createdAt: new Date().toISOString()
      };
      state.items.push(item);
      saveSettlements();
      state.month = monthKeyOf(date) || state.month;
      els.title.value = '';
      renderSettlements();
      toast('정산 리스트에 추가했어요: 실수령 ' + formatNumber(item.net) + '원');
    });

    function renderSettlements() {
      els.monthLabel.textContent = formatMonthLabel(state.month);
      var list = state.items.filter(function (it) { return monthKeyOf(it.date) === state.month; }).sort(function (a, b) {
        if (a.date !== b.date) return a.date < b.date ? -1 : 1;
        return String(a.createdAt).localeCompare(String(b.createdAt));
      });
      currentList = list;
      els.empty.hidden = list.length > 0;
      els.list.innerHTML = list.map(function (it) {
        var id = escapeHtml(it.id);
        var typeLabel = it.type === 'other' ? '기타 8.8%' : (it.rate === 'reduced' ? '사업 2.2%' : '사업 3.3%');
        return '<li class="settle-item">' +
          '<div class="settle-main"><div class="settle-title">' +
          '<span class="type-chip ' + (it.type === 'other' ? 'other' : 'business') + '">' + typeLabel + '</span>' +
          '<span>' + escapeHtml(it.title) + '</span>' +
          '<small>' + escapeHtml(String(it.date).slice(5).replace('-', '.')) + '</small></div>' +
          '<div class="settle-sub">세전 ' + formatNumber(it.gross) + '원 · 원천징수 ' + formatNumber(it.totalTax) + '원</div></div>' +
          '<div class="settle-amounts"><strong>' + formatNumber(it.net) + '원</strong><small>실수령</small></div>' +
          '<button type="button" class="btn btn-mini" data-del="' + id + '" aria-label="이 항목 삭제">삭제</button></li>';
      }).join('');

      var totals = summarizeSettlements(list);
      els.totals.innerHTML = totals.count
        ? '<div class="total-card"><span>세전 합계</span><strong>' + formatNumber(totals.gross) + '원</strong></div>' +
          '<div class="total-card"><span>원천징수 합계</span><strong>' + formatNumber(totals.totalTax) + '원</strong></div>' +
          '<div class="total-card"><span>실수령 합계</span><strong>' + formatNumber(totals.net) + '원</strong></div>'
        : '';
      els.csv.disabled = list.length === 0;
    }

    els.list.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-del]');
      if (!btn) return;
      var id = btn.getAttribute('data-del');
      state.items = state.items.filter(function (it) { return it.id !== id; });
      saveSettlements();
      renderSettlements();
      toast('삭제했어요.');
    });

    els.prev.addEventListener('click', function () { state.month = shiftMonthKey(state.month, -1); renderSettlements(); });
    els.next.addEventListener('click', function () { state.month = shiftMonthKey(state.month, 1); renderSettlements(); });
    els.today.addEventListener('click', function () { state.month = currentMonthKey(); renderSettlements(); });

    els.csv.addEventListener('click', function () {
      if (!currentList.length) return;
      var csv = buildSettlementCsv(currentList);
      downloadBlob('크리툴_정산_' + state.month + '.csv', new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      toast('CSV 파일을 만들었어요. 엑셀에서 바로 열려요!');
    });

    els.date.value = toISODate(new Date());
    updateRateVisibility();
    updateLabels();
    renderTaxResult();
    renderSettlements();
  }

  /* ======================================================================
   * 6-6. 탭 6 — 부가세 · 견적 계산기
   * ==================================================================== */

  function initVatTab() {
    var supplyEl = document.getElementById('vat-supply');
    if (!supplyEl) return;
    var els = {
      tax: document.getElementById('vat-tax'),
      total: document.getElementById('vat-total'),
      sales: document.getElementById('vat-sales'),
      purchase: document.getElementById('vat-purchase'),
      industry: document.getElementById('vat-industry'),
      compare: document.getElementById('vat-compare'),
      qClient: document.getElementById('quote-client'),
      qWork: document.getElementById('quote-work'),
      qValid: document.getElementById('quote-valid'),
      qText: document.getElementById('quote-text'),
      qCopy: document.getElementById('quote-copy')
    };
    var current = { supply: 0, vat: 0, total: 0 };

    function applyVat(res, sourceEl) {
      current = res;
      if (sourceEl !== supplyEl) supplyEl.value = res.supply ? formatNumber(res.supply) : '';
      if (sourceEl !== els.tax) els.tax.value = res.vat ? formatNumber(res.vat) : '';
      if (sourceEl !== els.total) els.total.value = res.total ? formatNumber(res.total) : '';
      renderQuote();
    }

    supplyEl.addEventListener('input', function () { applyVat(vatFromSupply(toAmount(supplyEl.value)), supplyEl); });
    els.tax.addEventListener('input', function () { applyVat(vatFromVat(toAmount(els.tax.value)), els.tax); });
    els.total.addEventListener('input', function () { applyVat(vatFromTotal(toAmount(els.total.value)), els.total); });

    function formatOnBlur(el) {
      el.addEventListener('blur', function () {
        var v = toAmount(el.value);
        el.value = v ? formatNumber(v) : '';
      });
    }
    formatOnBlur(supplyEl);
    formatOnBlur(els.tax);
    formatOnBlur(els.total);
    formatOnBlur(els.sales);
    formatOnBlur(els.purchase);

    function renderQuote() {
      var work = (els.qWork.value || '').trim() || '작업';
      var client = (els.qClient.value || '').trim();
      var valid = (els.qValid.value || '').trim() || '7일';
      if (current.supply <= 0) {
        els.qText.value = '위 「부가세 양방향 계산」에 공급가액을 입력하면 견적 안내 문구가 자동으로 완성돼요.';
        return;
      }
      els.qText.value = buildQuoteText({ supply: current.supply, vat: current.vat, total: current.total, client: client, work: work, valid: valid });
    }
    [els.qClient, els.qWork, els.qValid].forEach(function (el) {
      el.addEventListener('input', renderQuote);
    });
    els.qCopy.addEventListener('click', function () {
      if (current.supply <= 0) {
        toast('먼저 위에서 공급가액을 입력해 주세요.');
        supplyEl.focus();
        return;
      }
      copyText(els.qText.value, '견적 안내 문구를 복사했어요!');
    });

    function renderCompare() {
      var res = compareVatTypes({
        annualSales: toAmount(els.sales.value),
        annualPurchase: toAmount(els.purchase.value),
        valueAddedRate: Number(els.industry.value)
      });
      var g = res.general;
      var s = res.simplified;
      var html = '<div class="compare-grid">';

      html += '<div class="compare-card general' + (res.winner === 'general' ? ' is-winner' : '') + '">' +
        '<h4>일반과세자 <span class="tiny-chip">매입세액 전액 공제</span></h4>' +
        '<dl>' +
        '<div><dt>매출세액 (공급대가 × 10/110)</dt><dd>' + formatNumber(g.outputTax) + '원</dd></div>' +
        '<div><dt>매입세액 (공급대가 × 10/110)</dt><dd>− ' + formatNumber(g.inputTax) + '원</dd></div>' +
        '</dl>' +
        '<p class="compare-result"><span>납부세액</span><strong>' + formatNumber(g.payable) + '원</strong></p>' +
        (g.payable < 0 ? '<p class="hint">매입세액이 더 많아 ' + formatNumber(-g.payable) + '원 환급 대상이에요.</p>' : '') +
        '</div>';

      if (s) {
        html += '<div class="compare-card simplified' + (res.winner === 'simplified' ? ' is-winner' : '') + '">' +
          '<h4>간이과세자 <span class="tiny-chip">부가가치율 ' + res.valueAddedRate + '%</span>' +
          (res.exempt ? '<span class="tiny-chip">납부의무 면제</span>' : '') + '</h4>' +
          '<dl>' +
          '<div><dt>매출세액 (공급대가 × ' + res.valueAddedRate + '% × 10%)</dt><dd>' + formatNumber(s.outputTax) + '원</dd></div>' +
          '<div><dt>공제세액 (매입 공급대가 × 0.5%)</dt><dd>− ' + formatNumber(s.inputCredit) + '원</dd></div>' +
          '</dl>' +
          '<p class="compare-result"><span>납부세액' + (res.exempt ? ' <small>(면제 전 ' + formatNumber(s.payableBeforeRelief) + '원)</small>' : '') + '</span><strong>' + formatNumber(s.payable) + '원</strong></p>' +
          '</div>';
      } else {
        html += '<div class="compare-card simplified is-off"><h4>간이과세자</h4>' +
          '<p class="hint">연 공급대가가 1억 400만 원 이상이면 간이과세 대상이 아니에요. 일반과세자로 신고해야 해요.</p></div>';
      }
      html += '</div>';

      if (s) {
        if (res.winner === 'simplified') {
          html += '<p class="compare-verdict">이 조건에서는 <strong>간이과세자</strong>가 <strong>' + formatNumber(Math.abs(res.diff)) + '원</strong> 덜 내요. (일반 ' + formatNumber(g.payable) + '원 vs 간이 ' + formatNumber(s.payable) + '원)</p>';
        } else if (res.winner === 'general') {
          html += '<p class="compare-verdict">이 조건에서는 <strong>일반과세자</strong>가 <strong>' + formatNumber(Math.abs(res.diff)) + '원</strong> 덜 내요. (일반 ' + formatNumber(g.payable) + '원 vs 간이 ' + formatNumber(s.payable) + '원)</p>';
        } else {
          html += '<p class="compare-verdict is-tie">두 과세 유형의 납부세액이 같아요: ' + formatNumber(s.payable) + '원</p>';
        }
      }
      html += '<div class="callout ' + (res.eligible ? 'callout-info' : 'callout-warn') + ' compare-note">' + escapeHtml(res.note) + '</div>';
      els.compare.innerHTML = html;
    }

    els.sales.addEventListener('input', renderCompare);
    els.purchase.addEventListener('input', renderCompare);
    els.industry.addEventListener('change', renderCompare);

    renderCompare();
    renderQuote();
  }

  /* ======================================================================
   * 내보내기 (Node 테스트 · window.Creatool 에서 접근)
   * ==================================================================== */

  return {
    version: APP_VERSION,
    init: init,
    // 상수
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    STORAGE_KEYS: STORAGE_KEYS,
    DEFAULT_PHRASES: DEFAULT_PHRASES,
    INSTA_FILLERS: INSTA_FILLERS,
    HASHTAG_LIMIT: HASHTAG_LIMIT,
    PLATFORM_LIMITS: PLATFORM_LIMITS,
    CAROUSEL_RATIOS: CAROUSEL_RATIOS,
    INCOME_TYPES: INCOME_TYPES,
    BUSINESS_RATES: BUSINESS_RATES,
    DEFAULT_BUSINESS_RATE: DEFAULT_BUSINESS_RATE,
    businessRateOf: businessRateOf,
    OTHER_INCOME_LIMITS: OTHER_INCOME_LIMITS,
    VAT_LIMITS: VAT_LIMITS,
    VAT_INDUSTRY_RATES: VAT_INDUSTRY_RATES,
    // 유틸
    pad2: pad2,
    formatNumber: formatNumber,
    formatBytes: formatBytes,
    toAmount: toAmount,
    escapeHtml: escapeHtml,
    toISODate: toISODate,
    currentMonthKey: currentMonthKey,
    monthKeyOf: monthKeyOf,
    shiftMonthKey: shiftMonthKey,
    formatMonthLabel: formatMonthLabel,
    floor10: floor10,
    // 글자수
    splitGraphemes: splitGraphemes,
    countGraphemes: countGraphemes,
    utf8Bytes: utf8Bytes,
    eucKrBytes: eucKrBytes,
    countTextStats: countTextStats,
    convertInstaNewlines: convertInstaNewlines,
    countChar: countChar,
    // 해시태그
    parseHashtags: parseHashtags,
    sortHashtags: sortHashtags,
    hashtagStatus: hashtagStatus,
    // 세금
    computeBusinessIncome: computeBusinessIncome,
    computeOtherIncome: computeOtherIncome,
    computeIncome: computeIncome,
    grossFromNet: grossFromNet,
    // 부가세 · 견적
    vatFromSupply: vatFromSupply,
    vatFromTotal: vatFromTotal,
    vatFromVat: vatFromVat,
    compareVatTypes: compareVatTypes,
    buildQuoteText: buildQuoteText,
    // ZIP
    crc32: crc32,
    encodeUtf8: encodeUtf8,
    extFromBlob: extFromBlob,
    dosDateTime: dosDateTime,
    sanitizeZipName: sanitizeZipName,
    sanitizeStem: sanitizeStem,
    ZipBuilder: ZipBuilder,
    createZip: createZip,
    // 정산 CSV
    csvEscape: csvEscape,
    buildSettlementCsv: buildSettlementCsv,
    summarizeSettlements: summarizeSettlements,
    // 캐러셀
    computeImageSlices: computeImageSlices,
    fitCountFor: fitCountFor,
    describeFit: describeFit,
    drawSlice: drawSlice
  };
});
