/*!
 * 크리툴(Creatool) 사이트 설정 — 단일 설정 파일
 * ------------------------------------------------------------------
 * 이름·도메인을 바꿀 때는 이 파일의 값만 고치면 화면 전체에 자동 반영됩니다.
 *   - brand / brandEn : 헤더·푸터·<title>·OG 태그에 반영 (data-brand, data-brand-en 요소)
 *   - domain          : canonical·og:url·og:image 에 자동 반영
 *                       (robots.txt / sitemap.xml 안의 주소는 파일 안에서 직접 바꿔 주세요)
 *                       현재 값은 GitHub Pages 라이브 주소입니다. 커스텀 도메인(creatool.kr 등)을
 *                       연결할 때는 이 한 줄과 robots.txt · sitemap.xml · HTML 정적 태그만 바꾸면 됩니다.
 *   - description     : index.html 의 <meta name="description">·og:description 에 반영
 *   - contactEmail    : about.html / privacy.html 의 문의 이메일 자리에 반영
 *
 * HTML 소스의 기본 문구까지 함께 바꾸려면 index.html · about.html · privacy.html 에서
 * "크리툴" / "Creatool" 을 찾아 바꾸기 하세요. (JS가 꺼져 있어도 화면이 보이도록 기본값을 박아 두었습니다)
 */
window.CREATOOL_CONFIG = Object.freeze({
  brand: '크리툴',
  brandEn: 'Creatool',

  // GitHub Pages 라이브 주소 (끝에 / 없이). 커스텀 도메인 연결 시 'https://creatool.kr' 로 교체.
  domain: 'https://jiguland.github.io/creatool',

  tagline: '블로거·인스타 창작자·프리랜서를 위한 올인원 작업대',
  description:
    '크리툴(Creatool)은 블로그·인스타·프리랜서를 위한 무료 올인원 작업대입니다. 이모지까지 정확한 글자수 세기, 인스타 줄바꿈 변환, 해시태그 정리, 대가성 문구 보관함, 인스타 캐러셀 분할, 이미지 압축·WebP 변환, 원고료 원천징수 2.2%·3.3%·8.8% 계산, 부가세·견적 계산을 100% 브라우저 안에서 처리합니다.',

  // TODO: 실제 문의 이메일로 교체하세요.
  contactEmail: 'hello@creatool.kr',

  year: 2026,
});
