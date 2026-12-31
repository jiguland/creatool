# 크리툴 (Creatool) — 블로거·창작자 올인원 작업대 MVP

블로거·인스타그램 크리에이터·프리랜서를 위한 **단일 페이지 웹 작업대** 1차 프로토타입(v1.0.0)입니다.
설치·회원가입·서버 업로드가 없고, **모든 계산과 이미지 처리는 브라우저 안에서만** 이루어집니다(서버 전송 0바이트, 외부 CDN/스크립트 0개).

---

## 1. 파일 구성

| 파일 | 역할 |
|---|---|
| `index.html` | 앱 본체. 첫 방문 도구 모음(허브: 즐겨찾는·최근 사용한 도구 + 모든 도구 카드 6장) + 6개 도구 탭(시맨틱 HTML · 탭/패널 ARIA) + 메타/OG/JSON-LD + `<!-- [광고 자리] -->` 주석 3곳 |
| `styles.css` | B안 Creator Studio 디자인(크림 `#F7F4EF` + 포인트 보라 `#6D43A9`). 데스크톱은 헤더 가운데 6개 탭 + 2열 도구 카드 그리드, 모바일(≤900px)은 1열 + 하단 고정 3×2 도구 메뉴(가로 스크롤 없음, 터치 타깃 48px), 라이트 기본 + `prefers-color-scheme: dark` 자동 다크 모드. 가독성: 본문 16px·자간 −0.015em 이내·작은 라벨 0.85rem 이상·보조 텍스트 `--muted: #5d554d`(크림 배경 대비 6.66:1, WCAG AA 이상) |
| `app.js` | 6개 탭의 모든 로직 + `localStorage` + **자체 경량 ZIP 생성기**(STORE + CRC32, 외부 라이브러리 없음). 순수 함수는 `module.exports` 로 Node 테스트에서도 실행 |
| `site.config.js` | **브랜드 이름(`크리툴`/`Creatool`)·도메인·소개·문의 이메일 설정 한 곳** |
| `about.html` | 서비스 소개(만든 이유, 6개 도구, 원칙, 문의) |
| `privacy.html` | 개인정보처리방침(수집 정보 없음, localStorage 저장 항목 표, 쿠키·제3자 광고 예정 고지) |
| `robots.txt` | 크롤링 허용 + sitemap 주소 |
| `sitemap.xml` | index / about / privacy 3개 URL |
| `og-image.png` | OG·트위터 카드 이미지(1200×630) |
| `tests/run-tests.js` | 핵심 로직 자체 테스트 82건(글자수·EUC-KR·인스타 줄바꿈·해시태그·세금·부가세·ZIP·CSV·캐러셀 기하) |
| `tests/check-markup.js` | 마크업·연결 정적 점검 16건(id·탭 연결·외부 리소스 0건·광고 자리 주석·세율 UI 등) |
| `tests/smoke-dom.js` · `tests/smoke-dom-media.js` | (선택) jsdom 화면 스머크 테스트 65건 + 26건 — 탭 전환·글자수·보관함·세금·부가세·캐러셀·압축 UI 흐름 |
| `tests/make_og_image.py` | `og-image.png` 재생성 스크립트(Pillow) |

---

## 2. 로컬에서 확인하기

**방법 A — 파일 그대로 열기**: `index.html` 을 브라우저로 더블클릭. (모든 기능이 `file://` 에서 동작합니다. 클립보드는 자동으로 `execCommand` 폴백 사용)

**방법 B — 로컬 서버(권장)**
```bash
cd documents/creator_desk_mvp
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080 접속
```
> 모바일에서는 같은 와이파이에서 `http://<PC IP>:8080` 으로 접속해 터치 UI를 확인할 수 있어요.

### 자체 테스트 실행

```bash
cd documents/creator_desk_mvp

# 1) 문법 검사
node --check app.js
node --check site.config.js

# 2) 핵심 로직 테스트 (82건 — ZIP은 python3 zipfile 로 실제 무결성까지 확인)
node tests/run-tests.js

# 3) 마크업·연결 정적 점검
node tests/check-markup.js

# 4) (선택) 화면(DOM) 스머크 테스트 — jsdom 설치가 필요해요 (보통은 건너뛰어도 됨)
npm install --prefix /tmp/jsdom jsdom@24
NODE_PATH=/tmp/jsdom/node_modules node tests/smoke-dom.js
NODE_PATH=/tmp/jsdom/node_modules node tests/smoke-dom-media.js
```

> 이 작업 환경에서는 `node` 가 PATH 에 없어 번들 Node(`/workspace/tools/node/bin/node`, v20.18.1)로 실행했습니다.
> 예: `/workspace/tools/node/bin/node tests/run-tests.js`

### localStorage 키 (브라우저에만 저장)

| 키 | 내용 | 지우는 곳 |
|---|---|---|
| `creatool.v1.draft` | 글자수 탭 초안 | 글자수 탭 **지우기** 버튼 |
| `creatool.v1.tagGroups` | 내 해시태그 묶음 | 묶음 목록의 **✕** |
| `creatool.v1.phrases` | 내 대가성 문구 프리셋 | 프리셋의 **삭제** |
| `creatool.v1.settlements` | 원고료 정산 내역(월별) | 각 항목 **삭제** |
| `creatool.v1.lastTab` | 마지막으로 보던 탭 | 브라우저 사이트 데이터 삭제 |
| `creatool.v1.favorites` | 도구 모음에서 별로 고정한 즐겨찾는 도구 목록 | 별 버튼 다시 누르기 또는 사이트 데이터 삭제 |
| `creatool.v1.recent` | 최근에 연 도구(최대 4개) | 브라우저 사이트 데이터 삭제 |

초기화하려면 브라우저 개발자도구 콘솔에서 `localStorage.clear()` 또는 사이트 데이터 삭제.
이름을 바꿀 때는 키의 `creatool.` 접두사를 그대로 두면 기존 저장 데이터가 유지됩니다.

---

## 3. 이름 · 도메인 바꾸기 (한 줄 교체)

### 브랜드 이름 (`크리툴` → 다른 이름)

1. **`site.config.js`** 의 `brand` / `brandEn` 두 줄만 고치면 화면 전체에 자동 반영됩니다.
   - 헤더·푸터·`<title>`·`meta[name=description]`·OG `site_name`·canonical·og:url·문의 이메일·저작권 연도(`data-brand`, `data-brand-en`, `data-year`, `data-contact-email` 요소)이 JS로 갱신됩니다.
2. JS가 꺼져 있을 때의 기본 문구까지 바꾸려면 `index.html` · `about.html` · `privacy.html` 에서 `크리툴`, `Creatool` 을 **찾아 바꾸기** 하세요. (SEO용 정적 `<title>`/OG 문구도 여기입니다)
3. `tests/make_og_image.py` 상단의 `BRAND` / `BRAND_EN` 을 고치고 `python3 tests/make_og_image.py` 로 `og-image.png` 재생성.
4. `tests/check-markup.js` 의 브랜드 확인 문구(`크리툴`, `Creatool`)도 함께 바꿔 주세요.

### 도메인

- **현재 라이브 주소**: `https://jiguland.github.io/creatool/` (GitHub Pages 저장소 `jiguland/creatool`)
- **커스텀 도메인 후보**: `creatool.kr` (아직 구매 전. 구매·DNS 연결 후 아래 곳을 한 번에 교체)
- 교체할 곳:
  1. `site.config.js` → `domain: 'https://creatool.kr'` (canonical·og:url·og:image 자동 반영)
  2. `robots.txt` → `Sitemap:` 주소
  3. `sitemap.xml` → `<loc>` 3개
  4. 각 HTML의 정적 `<link rel="canonical">`, `og:url`, `og:image`, `twitter:image`, JSON-LD `url` **문자열** (JS 미실행 환경·크롤러 대비)
  5. `app.js` 의 `DEFAULT_CONFIG.domain` (설정 파일이 안 불렸을 때의 기본값; `site.config.js` 와 같은 값으로 유지)
  6. `tests/check-markup.js` · `tests/smoke-dom.js` 의 사이트 주소 문자열

---

## 4. GitHub Pages 배포 (완료 — `jiguland/creatool`)

- **저장소**: https://github.com/jiguland/creatool (공개)
- **라이브**: https://jiguland.github.io/creatool/
- **배포 방식**: `main` 브랜치 `/` (root) → GitHub Pages *Deploy from a branch*
- 저장소에는 배포에 필요한 파일만 올라갑니다. `.gitignore` 가 `tests/` · `node_modules/` 를 제외합니다.

### 수정 후 다시 배포하기

```bash
cd documents/creator_desk_mvp
git add -A && git commit -m "fix: 내용" && git push
```

푸시하면 1~2분 안에 Pages 가 자동으로 다시 배포됩니다.

### 커스텀 도메인(예: `creatool.kr`) 연결 시

1. 도메인 DNS 에서 A 레코드(185.199.108.153 · .109.153 · .110.153 · .111.153) 4개 또는 CNAME(`jiguland.github.io`) 설정
2. 저장소 → **Settings → Pages** → **Custom domain** 입력 → Save → **Enforce HTTPS** 체크
3. 저장소 루트에 `CNAME` 파일이 자동 생성됩니다.
4. 위 **3. 도메인 교체할 곳** 의 주소를 `https://creatool.kr` 로 바꿔 테스트 후 다시 푸시하세요. (Pages 주소로 접속하면 `creatool.kr` 로 자동 이동)
5. Google Search Console · 네이버 서치어드바이저에 사이트 등록 → `sitemap.xml` 제출.

> 애드센스·검색 노출은 도메인 확정 및 콘텐츠 보강 후 진행하는 것을 권장합니다. (현재 `about.html`·`privacy.html`·`robots.txt`·`sitemap.xml` 이 준비되어 있음)

---

## 5. 애드센스 · 크몽 연결 위치

### Google AdSense 광고 자리 (주석 3곳 — 지금은 광고 코드 없음)

| 위치 | `index.html` 안에서 찾을 말 |
|---|---|
| ① 상단 (인트로 아래, 첫 탭 위) | `<!-- [광고 자리 1 · 상단] … -->` |
| ② 중단 (이미지 압축 탭 끝, 원고료 탭 앞) | `<!-- [광고 자리 2 · 중단] … -->` |
| ③ 하단 (부가세 탭 끝, 푸터 앞) | `<!-- [광고 자리 3 · 하단] … -->` |

- 승인 후 각 주석 자리에 광고 단위 코드를 넣으세요.
  ```html
  <ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-XXXXXXXXXXXXXXXX"
       data-ad-slot="0000000000" data-ad-format="auto" data-full-width-responsive="true"></ins>
  <script>window.adsbygoogle = window.adsbygoogle || []; (adsbygoogle = window.adsbygoogle || []).push({});</script>
  ```
- `<head>` 에 AdSense 스크립트 1줄, 루트에 `ads.txt` (`google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`) 추가.
- 광고를 붙이면 `privacy.html` 의 **4. 쿠키 및 제3자 광고** 문구가 실제 도입 내용과 맞는지 확인하세요. (이미 고지 문구가 준비되어 있음)
- 광고가 있어도 앱의 입력 데이터(글·이미지·정산 내역)는 어떤 스크립트로도 읽혀 외부로 나가지 않습니다. 광고 스크립트는 앱의 `localStorage` 키에 접근하지 않습니다.

### 크몽 · 유료 가이드/템플릿 자리

- `index.html` 의 원고료 탭 하단 `#tax-guide-box` 카드 안에 주석 `<!-- [크몽 상품 링크 자리] … -->` 가 있습니다.
- 현재는 “준비 중” 안내 박스만 있고 **하드코딩된 외부 결제 링크는 없습니다**. 상품이 준비되면 이 카드의 문구를 실제 안내로 바꾸고 `<a href="https://kmong.com/…" target="_blank" rel="noopener">` 버튼을 추가하세요. (그때 `tests/check-markup.js` 의 ‘외부 결제 링크 없음’ 점검을 해제)

---

## 6. 각 탭 구현 메모

### ① 글자수 · SNS 변환
- 글자수는 `Intl.Segmenter('ko', { granularity: 'grapheme' })` **문자소 기준**(이모지 ZWJ·피부톤·국기 = 1자). 참고용으로 JS `.length` 도 함께 표시하고, 차이가 나면 경고 배너로 설명합니다.
- 바이트: **EUC-KR** = ASCII 1B · 한글/한자/KS X 1001 기호 2B · 줄바꿈 2B(CRLF 기준) · EUC-KR에 없는 문자(이모지 등)는 대체문자 1B. `TextDecoder('euc-kr')` 로 만든 문자 집합을 지연 생성해 판정합니다. / **UTF-8** = `TextEncoder`.
- 플랫폼 한도 바: 인스타 캡션 2,200 · 인스타 프로필 150 · X 280 · 스레드 500 · 네이버 블로그 제목 100 · 직접 입력 목표.
- 인스타 줄바꿈 변환: 빈 줄 → `U+2800`(점자 빈칸) 또는 `U+3164`(한글 채움). ‘모든 줄 앞에 넣기’ 모드도 지원. 변환 결과의 **숨은 문자 포함 실제 글자수**와 2,200자 한도까지 남은 글자수를 경고 박스로 표시합니다.
- 초안은 입력 후 0.4초 디바운스로 `localStorage` 자동 저장.

### ② 해시태그 · 문구 보관함
- 해시태그: 공백·쉼표·줄바꿈 등으로 구분, `#` 자동 부착, 대소문자·NFC/NFD 정규화 후 중복 제거, 정렬(입력순/가나다/짧은/긴 순), 30개 기준 상태(여유/주의/초과).
- 대가성 문구 기본 7종(공정위·체험단·쿠팡 파트너스 공식 문구·릴스) + 내 프리셋 추가/삭제/복사 + 단골 해시태그 묶음 저장/불러오기/복사/삭제.

### ③ 인스타 캐러셀 분할
- 비율 4:5(1080×1350) · 1:1(1080×1080) · 3:4(1080×1440), 2~10장, 방향(자동/가로/세로), 꽉 채우기(cover) / 단색 여백(contain: 흰색·검정·커스텀), PNG/JPG/WebP + 품질, 파일명 접두어.
- ‘비율에 딱 맞는 장 수’ 계산 버튼: 원본 비율에 맞춰 크롭 없이 나뉘는 장 수를 제안.
- 연결 미리보기 스트립(번호 배지 + 슬라이드별 저장), **번호 매긴 ZIP**(`carousel_01.png` …).
- HEIC 파일은 브라우저가 열지 못하므로 올릴 때 안내합니다.

### ④ 이미지 압축 · 변환
- 여러 장 드래그&드롭 → WebP/JPG/PNG, 품질 40~100%, 최대 긴 변 1080/1200/원본.
- 전/후 용량(KB·MB)과 절감률 %, 합계 요약, 개별 저장 + 전체 ZIP(파일명 충돌 시 `_2`).
- Canvas 재인코딩이라 **EXIF·GPS 메타데이터가 자동 제거**됩니다. PNG는 무손실이라 품질 슬라이더가 숨겨집니다.

### ⑤ 원고료 세금 · 2.2% · 3.3% · 8.8% 계산기
- 사업소득 **2.2%(기본, 2027년 지급분~)**: 소득세 `지급액×2%`(10원 미만 절사) + 지방소득세 `소득세×10%`(10원 미만 절사). 2027.1.1 시행 소득세법 제129조 제1항 제3호(법률 제22151호) — 일한 날이 아니라 **지급한 날** 기준(부칙 제16조).
- 사업소득 **3.3%(2026년 지급분·예외 직군)**: 소득세 `지급액×3%` + 지방소득세 `0.3%`. 의료보건 용역·보험모집인·방문판매원·후원방문판매원·음료품 배달원은 계속 3.3%.
- `BUSINESS_RATES`(`reduced`/`standard`) · `computeBusinessIncome(gross, rateId)` · `computeIncome(type, gross, rateId)` · `grossFromNet(type, net, rateId)` — `rateId` 생략 시 2.2% 기본.
- 정산 항목은 `rate: 'reduced' | 'standard'`를 함께 저장하고, 예전에 저장된(rate 없는) 사업소득 항목은 3.3%로 표시·CSV 내보내기.
- 기타소득 8.8%: 과세표준 = `지급액×40%`(필요경비 60%, 원 미만 절사) → 소득세 20% + 지방소득세 10%.
- **과세최저한**: 건별 기타소득금액 ≤ 5만 원(지급액 12만 5,000원 이하)이면 비과세 (소득세법 제84조).
- 방향: 세전 → 실수령 / 실수령 → 세전 역산(±80원 범위에서 실수령이 목표에 가장 가까운 세전 금액을 찾음, 10원 절사 때문에 정확히 일치하지 않을 수 있어 차이를 안내).
- [내 정산 리스트에 추가] → 월별 목록·세전/원천징수/실수령 합계·건별 삭제·CSV(UTF-8 BOM).
- 하단 `#tax-guide-box`: 연간 종합소득세·절세 가이드 자리(크몽 링크 placeholder, 현재 외부 링크 없음).

### ⑥ 부가세 · 견적 계산기
- 공급가액 ↔ 부가세(10%, 원 단위 반올림) ↔ 합계 양방향.
- 일반과세자 vs 간이과세자 연간 비교(2026년 기준):
  - 일반: 매출세액(공급대가×10/110) − 매입세액(공급대가×10/110)
  - 간이: 매출 공급대가 × 업종별 부가가치율(15/20/25/30/40%) × 10% − 매입 공급대가 × 0.5%
  - 간이과세 대상: 직전 연도 공급대가 **1억 400만 원 미만** / 납부의무 면제: **4,800만 원 미만** (부동산임대업·과세유흥장소는 4,800만 원 미만 — 안내 문구에만 표시)
- 클라이언트 전송용 견적 안내 문구: 공급가액·부가세·합계·유효기간 자동 반영 + 원클릭 복사.

### ZIP 생성기 (자체 구현)
- `ZipBuilder` — 압축 방식 STORE(무압축), CRC32(IEEE), UTF-8 파일명 플래그(0x0800), 로컬 헤더 + 중앙 디렉터리 + EOCD. 외부 라이브러리·CDN 없이 오프라인 동작.
- 한계: 무압축이므로 ZIP 크기 = 원본 파일 크기 합(PNG·JPG·WebP는 이미 압축된 파일이라 실질 손해가 거의 없음). 4GB 이상·65,535개 초과 파일은 대상 아님.

---

## 7. 알려진 한계 · 주의사항

- **HEIC/HEIF**: 브라우저가 디코딩하지 못합니다. 아이폰 `설정 → 카메라 → 포맷 → 높은 호환성` 또는 JPG 변환 후 사용. (안내 문구·토스트 있음)
- **대용량 이미지**: 1080×1440×10장 PNG 등은 캔버스 메모리를 많이 씁니다. 모바일에서는 ZIP 저장 시 잠시 느려질 수 있어요.
- **X(트위터) 글자수**: 한글 2자 가중치(cp 단위)를 적용하지 않은 단순 글자수입니다. (화면에 명시)
- **세금 계산**: 2027년 1월 시행 세법(사업소득 2.2%/3.3%, 기타소득 8.8%) 기준 참고용. 실제 신고·납부는 전문가 확인 필요. ‘소액부징수(원천징수세액 1,000원 미만)’는 계산에 반영하지 않고 안내 문구로만 고지합니다.
- **EUC-KR**: WHATWG `euc-kr`(CP949) 기준. `TextDecoder('euc-kr')` 가 없는 아주 오래된 브라우저에서는 한글 외 문자를 1B로 셉니다.
- **localStorage**: 기기·브라우저별로 따로 저장됩니다(동기화 없음). 시크릿 모드·저장 공간 부족 시 저장이 거부될 수 있어 토스트로 안내합니다.
- **CSS**: `color-mix()`, `:has()` 는 최신 브라우저(Chrome 111+ / Safari 15.4+ / Firefox 121+) 기준입니다. 구형에서는 색·스와치 강조가 약간 다르게 보일 수 있습니다.
- **웹폰트**: 외부 요청을 피하려고 시스템 폰트 스택(Pretendard 설치돼 있으면 사용)을 씁니다.

---

## 8. 추후 확장 포인트

1. **도메인·검색 등록**: 커스텀 도메인 후보 `creatool.kr` 구매·연결 → Search Console·서치어드바이저 등록. (현재 라이브: GitHub Pages `https://jiguland.github.io/creatool/`)
2. **PWA**: `manifest.webmanifest` + Service Worker 로 오프라인 설치형 앱(현재도 `file://` 동작).
3. **수익화**: 애드센스 광고 자리 3곳, `#tax-guide-box` 에 크몽 가이드·템플릿 링크 연결.
4. **콘텐츠 SEO**: 도구별 가이드 글(예: “인스타 줄바꿈 팁”, “2.2% vs 3.3% vs 8.8% 차이”)을 `guides/` 로 추가해 내부 링크.
5. **기능**:
   - 글자수: X 가중치(한글 2자) 정확 모드, 금지어 검사, 원고료 단가 계산(글자당 단가).
   - 캐러셀: 이미지 위 페이드 인디케이터, 슬라이드별 문구 오버레이, JPG 품질 자동 추천.
   - 압축: 목표 용량(예: 1MB 이하) 자동 품질 탐색, 일괄 이름 규칙.
   - 정산: 연간 합계·차트, 세금계산서/영수증 메모, 5월 신고용 엑셀 템플릿 내보내기.
   - 부가세: 간이과세 업종 코드 선택 도우미, 분기별 예정고지 계산.
6. **접근성**: 스크린리더 라이브 리전 세분화, 색 대비 점검(axe), 키보드 드래그 대체.
7. **다국어**: UI 문자열을 `site.config.js` 의 `locale` 로 분리.

---

문의 이메일은 `site.config.js` 의 `contactEmail` 값을 바꿔 주세요. (현재 임시값: `hello@creatool.kr`)
