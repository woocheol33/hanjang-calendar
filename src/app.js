/* 한장달력 · 화면 */
(function () {
  'use strict';
  var C = Core, doc0 = document, $ = function (id) { return doc0.getElementById(id); };

  // ───────────────────────── 작은 도구
  /* 글자는 언제나 textContent로만 넣는다. 사용자 글이 코드로 읽히는 일이 없게 innerHTML은 아래 그림 상수에만 쓴다. */
  function h(tag, props) {
    var el = doc0.createElement(tag), i, k;
    if (props) for (k in props) {
      var v = props[k];
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = String(v).replace(/([’”])(?=[가-힣])/g, '$1\u2060'); // 닫는 따옴표와 조사가 줄 끝에서 떨어지지 않게 한다
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'disabled' || k === 'hidden') el[k] = !!v;
      else if (k === 'style') el.style.cssText = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, kid) {
    if (kid === null || kid === undefined || kid === false) return;
    if (Array.isArray(kid)) kid.forEach(function (x) { add(el, x); });
    else el.appendChild(typeof kid === 'string' || typeof kid === 'number' ? doc0.createTextNode(String(kid)) : kid);
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
  var P = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  var ICONS = {
    book: '<path d="M5 4.5h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>',
    run: '<circle cx="14.5" cy="5" r="1.8"/><path d="M6 20l3.5-4.5 2-3.5-2.5-2.5 3.5-2 3 3 3 1"/><path d="M11.5 12l3 2.5V20"/>',
    study: '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2.5 19.5h19"/>',
    meal: '<path d="M7 3v7a2 2 0 0 0 2 2v9M5 3v5M9 3v5M11 3v5"/><path d="M17 21V3c-2 1-3 3.500-3 6.500S15 13 17 13"/>',
    talk: '<path d="M4 6.500A2.500 2.500 0 0 1 6.500 4h11A2.500 2.500 0 0 1 20 6.500v7a2.500 2.500 0 0 1-2.500 2.500H11l-4.500 4v-4A2.500 2.500 0 0 1 4 13.500z"/>',
    etc: '<path d="M12 3.500l2.600 5.300 5.900.900-4.250 4.100 1 5.800L12 16.900 6.750 19.600l1-5.800L3.500 9.700l5.900-.900z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.400 13.500a1.700 1.700 0 0 0 .300 1.900l.100.100a2 2 0 1 1-2.800 2.800l-.100-.100a1.700 1.700 0 0 0-2.900 1.200V20a2 2 0 1 1-4 0v-.100a1.700 1.700 0 0 0-2.900-1.200l-.100.100a2 2 0 1 1-2.800-2.800l.100-.100a1.700 1.700 0 0 0-1.200-2.900H4a2 2 0 1 1 0-4h.100a1.700 1.700 0 0 0 1.200-2.900l-.100-.100a2 2 0 1 1 2.800-2.800l.100.100a1.700 1.700 0 0 0 2.900-1.200V4a2 2 0 1 1 4 0v.100a1.700 1.700 0 0 0 2.900 1.200l.100-.100a2 2 0 1 1 2.800 2.800l-.100.100a1.700 1.700 0 0 0 1.200 2.900h.100a2 2 0 1 1 0 4h-.100a1.700 1.700 0 0 0-1.500 1z"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10h17M8 3v4M16 3v4M12 12.500v5M9.500 15h5"/>',
    left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', down: '<path d="M5 9l7 7 7-7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
    play: '<rect x="3.5" y="5" width="17" height="14" rx="3.5"/><path d="M10.4 9.3v5.4l4.6-2.7z" fill="currentColor"/>',
    note: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    spark: '<path d="M11 4l1.9 5.1L18 11l-5.1 1.9L11 18l-1.9-5.1L4 11l5.1-1.9z"/><path d="M18.5 16v4M16.5 18h4"/>',
    cloud: '<path d="M7 18.5a4 4 0 0 1-.6-7.95 5.5 5.5 0 0 1 10.7-1.1A4.5 4.5 0 0 1 17 18.5z"/>',
    pen: '<path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.5z"/><path d="M14.5 6l3 3"/>',
    game: '<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7 12.5h3.5M8.75 10.75v3.5M15.5 11.5h.01M17.5 13.5h.01"/>',
    bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 17.5h2"/>',
    coffee: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.500a2.500 2.500 0 0 1 0 5H16M8.500 3.500v2M12.500 3.500v2"/>',
    clinic: '<rect x="4" y="4" width="16" height="16" rx="4.500"/><path d="M12 8.500v7M8.500 12h7"/>',
    cake: '<path d="M4 20v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6zM12 12V8.500"/><path d="M4 16.500c2.700 1.600 5.300-1.600 8 0s5.300-1.600 8 0M12 5v.010"/>',
    card: '<rect x="3" y="5.500" width="18" height="13" rx="2.500"/><path d="M3 10h18M7 14.500h3"/>',
    swap: '<path d="M7 4L3.500 7.500 7 11M3.500 7.500h13M17 13l3.500 3.500L17 20M20.500 16.500h-13"/>'
  };
  function icon(name, sw) {
    var s = h('span', { 'aria-hidden': 'true', style: 'display:contents' });
    s.innerHTML = '<svg viewBox="0 0 24 24" ' + (sw ? P.replace('stroke-width="2"', 'stroke-width="' + sw + '"') : P) + '>' + ICONS[name] + '</svg>';
    return s.firstChild;
  }
  var PALETTE = ['#E5484D', '#F76B15', '#C98A04', '#30A46C', '#12A594', '#3E63DD', '#8E4EC6', '#D6409F', '#3B3B3B'];
  var TYPE_COLOR = { book: '#30A46C', run: '#F76B15', study: '#3E63DD', meal: '#E5484D', talk: '#8E4EC6', etc: '#3B3B3B' };
  var TYPE_NAME = { book: '책', run: '운동', study: '공부', meal: '밥', talk: '모임', etc: '그 밖' };
  var hash = C.hash;
  /* 구독 색은 종류마다 다르게, 한 달력 안에서는 되도록 겹치지 않게 */
  var SUB_COLOR = { play: '#5B5BD6', note: '#12A594', spark: '#2B2B2B', cloud: '#0588F0', pen: '#D6409F', book: '#30A46C', game: '#8E4EC6', bag: '#E5484D', run: '#F76B15', study: '#3E63DD', phone: '#0D74CE', card: '#60646C' };
  var SUB_NEXT = ['#5B5BD6', '#D6409F', '#0588F0', '#12A594', '#E5484D', '#8E4EC6', '#2B2B2B', '#F76B15', '#30A46C', '#60646C'];
  function subColor(it) { var g = glyph(it); return g !== 'card' && SUB_COLOR[g] || SUB_NEXT[hash(String(it.title || '')) % SUB_NEXT.length]; }
  function colorOf(it) { return it.color || (it.kind === 'sub' ? subColor(it) : TYPE_COLOR[it.type] || '#3B3B3B'); }
  /* 글자 하나 대신 보면 아는 그림. 구독은 이름에 든 낱말로, 모임은 이름과 종류로 고른다. 상표 그림은 쓰지 않는다. */
  var SUB_ICON = [[/영상|비디오|티비|tv|video|플릭스|튜브|드라마|영화|ott/i, 'play'], [/음악|뮤직|music|노래|라디오/i, 'note'], [/ai|비서|챗|봇/i, 'spark'], [/클라우드|cloud|보관|저장|드라이브|백업|사진/i, 'cloud'],
    [/그림|디자인|작업실|드로잉|편집|글꼴/, 'pen'], [/책|도서|독서|북|신문|뉴스|잡지|매거진/, 'book'], [/게임|game/i, 'game'], [/배송|배달|마트|쇼핑|멤버십|장보기|식단|도시락|생수|꽃|영양제|세탁/, 'bag'],
    [/헬스|운동|요가|필라|수영|gym/i, 'run'], [/강의|학습|수업|클래스|학원|영어|공부/, 'study'], [/통신|요금제|휴대폰|인터넷|보안/, 'phone']];
  var MEET_ICON = [[/커피|카페|차 한/, 'coffee'], [/영화|공연|전시|연극/, 'play'], [/병원|진료|치과|검진|접종|상담/, 'clinic'], [/생일|잔치|결혼|집들이|송년|파티/, 'cake'], [/노래|합주|연주/, 'note']];
  function glyph(it) {
    var L = it.kind === 'sub' ? SUB_ICON : MEET_ICON, i;
    for (i = 0; i < L.length; i++) if (L[i][0].test(it.title || '')) return L[i][1];
    return it.kind === 'sub' ? 'card' : it.type;
  }
  /* 아는 서비스는 그 서비스 아이콘으로. 그림: Simple Icons(CC0). 상표는 각 회사의 것이다. */
  var BRAND = [
    [/넷플릭스|netflix/i, '#0B0B0B', '#E50914', 'm5.398 0 8.348 23.602c2.346.059 4.856.398 4.856.398L10.113 0H5.398zm8.489 0v9.172l4.715 13.33V0h-4.715zM5.398 1.5V24c1.873-.225 2.81-.312 4.715-.398V14.83L5.398 1.5z'],
    [/스포티파이|spotify/i, '#1ED760', '#0B0B0B', 'M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z'],
    [/유튜브 ?뮤직|youtube ?music/i, '#FF0033', '#fff', 'M12 0C5.376 0 0 5.376 0 12s5.376 12 12 12 12-5.376 12-12S18.624 0 12 0zm0 19.104c-3.924 0-7.104-3.18-7.104-7.104S8.076 4.896 12 4.896s7.104 3.18 7.104 7.104-3.18 7.104-7.104 7.104zm0-13.332c-3.432 0-6.228 2.796-6.228 6.228S8.568 18.228 12 18.228s6.228-2.796 6.228-6.228S15.432 5.772 12 5.772zM9.684 15.54V8.46L15.816 12l-6.132 3.54z'],
    [/유튜브|youtube/i, '#fff', '#FF0033', 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z'],
    [/애플 ?뮤직|apple ?music/i, '#FA2D48', '#fff', 'M23.994 6.124a9.23 9.23 0 00-.24-2.19c-.317-1.31-1.062-2.31-2.18-3.043a5.022 5.022 0 00-1.877-.726 10.496 10.496 0 00-1.564-.15c-.04-.003-.083-.01-.124-.013H5.986c-.152.01-.303.017-.455.026-.747.043-1.49.123-2.193.4-1.336.53-2.3 1.452-2.865 2.78-.192.448-.292.925-.363 1.408-.056.392-.088.785-.1 1.18 0 .032-.007.062-.01.093v12.223c.01.14.017.283.027.424.05.815.154 1.624.497 2.373.65 1.42 1.738 2.353 3.234 2.801.42.127.856.187 1.293.228.555.053 1.11.06 1.667.06h11.03a12.5 12.5 0 001.57-.1c.822-.106 1.596-.35 2.295-.81a5.046 5.046 0 001.88-2.207c.186-.42.293-.87.37-1.324.113-.675.138-1.358.137-2.04-.002-3.8 0-7.595-.003-11.393zm-6.423 3.99v5.712c0 .417-.058.827-.244 1.206-.29.59-.76.962-1.388 1.14-.35.1-.706.157-1.07.173-.95.045-1.773-.6-1.943-1.536a1.88 1.88 0 011.038-2.022c.323-.16.67-.25 1.018-.324.378-.082.758-.153 1.134-.24.274-.063.457-.23.51-.516a.904.904 0 00.02-.193c0-1.815 0-3.63-.002-5.443a.725.725 0 00-.026-.185c-.04-.15-.15-.243-.304-.234-.16.01-.318.035-.475.066-.76.15-1.52.303-2.28.456l-2.325.47-1.374.278c-.016.003-.032.01-.048.013-.277.077-.377.203-.39.49-.002.042 0 .086 0 .13-.002 2.602 0 5.204-.003 7.805 0 .42-.047.836-.215 1.227-.278.64-.77 1.04-1.434 1.233-.35.1-.71.16-1.075.172-.96.036-1.755-.6-1.92-1.544-.14-.812.23-1.685 1.154-2.075.357-.15.73-.232 1.108-.31.287-.06.575-.116.86-.177.383-.083.583-.323.6-.714v-.15c0-2.96 0-5.922.002-8.882 0-.123.013-.25.042-.37.07-.285.273-.448.546-.518.255-.066.515-.112.774-.165.733-.15 1.466-.296 2.2-.444l2.27-.46c.67-.134 1.34-.27 2.01-.403.22-.043.442-.088.663-.106.31-.025.523.17.554.482.008.073.012.148.012.223.002 1.91.002 3.822 0 5.732z'],
    [/애플 ?(tv|티비)|apple ?tv/i, '#0B0B0B', '#fff', 'M20.57 17.735h-1.815l-3.34-9.203h1.633l2.02 5.987c.075.231.273.9.586 2.012l.297-.997.33-1.006 2.094-6.004H24zm-5.344-.066a5.76 5.76 0 0 1-1.55.207c-1.23 0-1.84-.693-1.84-2.087V9.646h-1.063V8.532h1.121V7.081l1.476-.602v2.062h1.707v1.113H13.38v5.805c0 .446.074.75.214.932.14.182.396.264.75.264.207 0 .495-.041.883-.115zm-7.29-5.343c.017 1.764 1.55 2.358 1.567 2.366-.017.042-.248.842-.808 1.658-.487.71-.99 1.418-1.79 1.435-.783.016-1.03-.462-1.93-.462-.89 0-1.17.445-1.913.478-.758.025-1.344-.775-1.838-1.484-.998-1.451-1.765-4.098-.734-5.88.51-.89 1.426-1.451 2.416-1.46.75-.016 1.468.512 1.93.512.461 0 1.327-.627 2.234-.536.38.016 1.452.157 2.136 1.154-.058.033-1.278.743-1.27 2.219M6.468 7.988c.404-.495.685-1.18.61-1.864-.585.025-1.294.388-1.723.883-.38.437-.71 1.138-.619 1.806.652.05 1.328-.338 1.732-.825Z'],
    [/아이클라우드|icloud/i, '#fff', '#3693F3', 'M13.762 4.29a6.51 6.51 0 0 0-5.669 3.332 3.571 3.571 0 0 0-1.558-.36 3.571 3.571 0 0 0-3.516 3A4.918 4.918 0 0 0 0 14.796a4.918 4.918 0 0 0 4.92 4.914 4.93 4.93 0 0 0 .617-.045h14.42c2.305-.272 4.041-2.258 4.043-4.589v-.009a4.594 4.594 0 0 0-3.727-4.508 6.51 6.51 0 0 0-6.511-6.27z'],
    [/노션|notion/i, '#fff', '#0B0B0B', 'M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z'],
    [/피그마|figma/i, '#0B0B0B', '#fff', 'M15.852 8.981h-4.588V0h4.588c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.491-4.49 4.491zM12.735 7.51h3.117c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-3.117V7.51zm0 1.471H8.148c-2.476 0-4.49-2.014-4.49-4.49S5.672 0 8.148 0h4.588v8.981zm-4.587-7.51c-1.665 0-3.019 1.355-3.019 3.019s1.354 3.02 3.019 3.02h3.117V1.471H8.148zm4.587 15.019H8.148c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h4.588v8.98zM8.148 8.981c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h3.117V8.981H8.148zM8.172 24c-2.489 0-4.515-2.014-4.515-4.49s2.014-4.49 4.49-4.49h4.588v4.441c0 2.503-2.047 4.539-4.563 4.539zm-.024-7.51a3.023 3.023 0 0 0-3.019 3.019c0 1.665 1.365 3.019 3.044 3.019 1.705 0 3.093-1.376 3.093-3.068v-2.97H8.148zm7.704 0h-.098c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h.098c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.49-4.49 4.49zm-.097-7.509c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h.098c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-.098z'],
    [/클로드|claude/i, '#D97757', '#fff', 'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z'],
    [/드롭박스|dropbox/i, '#0061FF', '#fff', 'M6 1.807L0 5.629l6 3.822 6.001-3.822L6 1.807zM18 1.807l-6 3.822 6 3.822 6-3.822-6-3.822zM0 13.274l6 3.822 6.001-3.822L6 9.452l-6 3.822zM18 9.452l-6 3.822 6 3.822 6-3.822-6-3.822zM6 18.371l6.001 3.822 6-3.822-6-3.822L6 18.371z'],
    [/구글 ?(드라이브|원)|google ?(drive|one)/i, '#fff', '#1A73E8', 'M12.01 1.485c-2.082 0-3.754.02-3.743.047.01.02 1.708 3.001 3.774 6.62l3.76 6.574h3.76c2.081 0 3.753-.02 3.742-.047-.005-.02-1.708-3.001-3.775-6.62l-3.76-6.574zm-4.76 1.73a789.828 789.861 0 0 0-3.63 6.319L0 15.868l1.89 3.298 1.885 3.297 3.62-6.335 3.618-6.33-1.88-3.287C8.1 4.704 7.255 3.22 7.25 3.214zm2.259 12.653-.203.348c-.114.198-.96 1.672-1.88 3.287a423.93 423.948 0 0 1-1.698 2.97c-.01.026 3.24.042 7.222.042h7.244l1.796-3.157c.992-1.734 1.85-3.23 1.906-3.323l.104-.167h-7.249z'],
    [/제미나이|gemini/i, '#fff', '#4E82EE', 'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81'],
    [/깃허브|github/i, '#0B0B0B', '#fff', 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12'],
    [/커서|cursor/i, '#0B0B0B', '#fff', 'M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23'],
    [/퍼플렉시티|perplexity/i, '#1F8A9B', '#fff', 'M22.3977 7.0896h-2.3106V.0676l-7.5094 6.3542V.1577h-1.1554v6.1966L4.4904 0v7.0896H1.6023v10.3976h2.8882V24l6.932-6.3591v6.2005h1.1554v-6.0469l6.9318 6.1807v-6.4879h2.8882V7.0896zm-3.4657-4.531v4.531h-5.355l5.355-4.531zm-13.2862.0676 4.8691 4.4634H5.6458V2.6262zM2.7576 16.332V8.245h7.8476l-6.1149 6.1147v1.9723H2.7576zm2.8882 5.0404v-3.8852h.0001v-2.6488l5.7763-5.7764v7.0111l-5.7764 5.2993zm12.7086.0248-5.7766-5.1509V9.0618l5.7766 5.7766v6.5588zm2.8882-5.0652h-1.733v-1.9723L13.3948 8.245h7.8478v8.087z'],
    [/네이버|naver/i, '#03C75A', '#fff', 'M16.273 12.845 7.376 0H0v24h7.726V11.156L16.624 24H24V0h-7.727v12.845Z'],
    [/^줌|zoom/i, '#0B5CFF', '#fff', 'M5.033 14.649H.743a.74.74 0 0 1-.686-.458.74.74 0 0 1 .16-.808L3.19 10.41H1.06A1.06 1.06 0 0 1 0 9.35h3.957c.301 0 .57.18.686.458a.74.74 0 0 1-.161.808L1.51 13.59h2.464c.585 0 1.06.475 1.06 1.06zM24 11.338c0-1.14-.927-2.066-2.066-2.066-.61 0-1.158.265-1.537.686a2.061 2.061 0 0 0-1.536-.686c-1.14 0-2.066.926-2.066 2.066v3.311a1.06 1.06 0 0 0 1.06-1.06v-2.251a1.004 1.004 0 0 1 2.013 0v2.251c0 .586.474 1.06 1.06 1.06v-3.311a1.004 1.004 0 0 1 2.012 0v2.251c0 .586.475 1.06 1.06 1.06zM16.265 12a2.728 2.728 0 1 1-5.457 0 2.728 2.728 0 0 1 5.457 0zm-1.06 0a1.669 1.669 0 1 0-3.338 0 1.669 1.669 0 0 0 3.338 0zm-4.82 0a2.728 2.728 0 1 1-5.458 0 2.728 2.728 0 0 1 5.457 0zm-1.06 0a1.669 1.669 0 1 0-3.338 0 1.669 1.669 0 0 0 3.338 0z'],
    [/플레이스테이션|playstation/i, '#0070D1', '#fff', 'M8.984 2.596v17.547l3.915 1.261V6.688c0-.69.304-1.151.794-.991.636.18.76.814.76 1.505v5.875c2.441 1.193 4.362-.002 4.362-3.152 0-3.237-1.126-4.675-4.438-5.827-1.307-.448-3.728-1.186-5.39-1.502zm4.656 16.241l6.296-2.275c.715-.258.826-.625.246-.818-.586-.192-1.637-.139-2.357.123l-4.205 1.5V14.98l.24-.085s1.201-.42 2.913-.615c1.696-.18 3.785.03 5.437.661 1.848.601 2.04 1.472 1.576 2.072-.465.6-1.622 1.036-1.622 1.036l-8.544 3.107V18.86zM1.807 18.6c-1.9-.545-2.214-1.668-1.352-2.32.801-.586 2.16-1.052 2.16-1.052l5.615-2.013v2.313L4.205 17c-.705.271-.825.632-.239.826.586.195 1.637.15 2.343-.12L8.247 17v2.074c-.12.03-.256.044-.39.073-1.939.331-3.996.196-6.038-.479z']
  ];
  function brandOf(it) { if (it.kind !== 'sub') return null; for (var i = 0; i < BRAND.length; i++) if (BRAND[i][0].test(it.title || '')) return BRAND[i]; return null; }
  var GCAL = 'M18.316 5.684H24v12.632h-5.684V5.684zM5.684 24h12.632v-5.684H5.684V24zM18.316 5.684V0H1.895A1.894 1.894 0 0 0 0 1.895v16.421h5.684V5.684h12.632zm-7.207 6.25v-.065c.272-.144.5-.349.687-.617s.279-.595.279-.982c0-.379-.099-.72-.3-1.025a2.05 2.05 0 0 0-.832-.714 2.703 2.703 0 0 0-1.197-.257c-.6 0-1.094.156-1.481.467-.386.311-.65.671-.793 1.078l1.085.452c.086-.249.224-.461.413-.633.189-.172.445-.257.767-.257.33 0 .602.088.816.264a.86.86 0 0 1 .322.703c0 .33-.12.589-.36.778-.24.19-.535.284-.886.284h-.567v1.085h.633c.407 0 .748.109 1.02.327.272.218.407.499.407.843 0 .336-.129.614-.387.832s-.565.327-.924.327c-.351 0-.651-.103-.897-.311-.248-.208-.422-.502-.521-.881l-1.096.452c.178.616.505 1.082.977 1.401.472.319.984.478 1.538.477a2.84 2.84 0 0 0 1.293-.291c.382-.193.684-.458.902-.794.218-.336.327-.72.327-1.149 0-.429-.115-.797-.344-1.105a2.067 2.067 0 0 0-.881-.689zm2.093-1.931l.602.913L15 10.045v5.744h1.187V8.446h-.827l-2.158 1.557zM22.105 0h-3.289v5.184H24V1.895A1.894 1.894 0 0 0 22.105 0zm-3.289 23.5l4.684-4.684h-4.684V23.5zM0 22.105C0 23.152.848 24 1.895 24h3.289v-5.184H0v3.289z';
  /* 모임 색은 흰 글자가 읽히게 짙은 쪽으로 고른다 */
  var DEEP = { book: '#1F7A4D', run: '#D2440C', study: '#2B4CD0', meal: '#CC2F45', talk: '#7440CF', etc: '#1C1C1E', coffee: '#8A5228', play: '#1C1C1E', clinic: '#0B7A75', cake: '#C2357F', note: '#0F6FB8' };
  function deepOf(it) { return DEEP[glyph(it)] || DEEP[it.type] || DEEP.etc; }
  function two(n) { n = String(n || '').replace(/\(.*$/, '').trim(); return /^[가-힣]{3}$/.test(n) ? n.slice(1) : n.slice(0, 2) || '·'; }
  function withName(a) { var w = a.slice(0, 2).join(', '), c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 ? '이랑' : '랑'); }
  /* '저녁'뿐인 이름은 '하린이랑 저녁'으로 보여 준다 */
  function meetName(it, who) {
    if (it.host || !who || !who.length || who.length > 2 || who.some(function (n) { return it.title.indexOf(n) >= 0; })) return it.title;
    return withName(who) + ' ' + it.title;
  }
  /* 달력과 목록에 쓰는 동그라미·네모 표시. 모임은 동그라미, 구독은 네모. */
  function badge(it, kind, who) {
    var b;
    if (kind === 'more') return h('span', { class: 'bd more num', text: '+' + it });
    if (kind === 'person') { b = h('span', { class: 'bd person', text: two(it) }); b.style.setProperty('--c', PALETTE[hash(it) % 8]); return b; }
    var br = brandOf(it);
    if (br) {
      b = h('span', { class: 'bd sub brand' + (br[1] === '#fff' ? ' white' : '') + (kind === 'trial' ? ' trial' : '') });
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="' + br[3] + '"/></svg>';
      b.style.setProperty('--c', br[1]); b.style.color = br[2];
      return b;
    }
    if (it.kind === 'sub') b = h('span', { class: 'bd sub' + (kind === 'trial' ? ' trial' : '') }, glyph(it) === 'card' && text0(it.title) ? h('span', { class: 'ini', text: text0(it.title).charAt(0).toUpperCase() }) : icon(glyph(it), 2.1));
    else { b = h('span', { class: 'bd meet', 'aria-hidden': 'true' }, icon(glyph(it), 2.2)); b.style.setProperty('--c', deepOf(it)); return b; }
    b.style.setProperty('--c', colorOf(it));
    return b;
  }

  // ───────────────────────── 자료와 저장
  var KEY = 'hanjang-calendar.v1', PREF = 'hanjang-calendar.prefs', SNAP = 'hanjang-calendar.snap';
  var S = { doc: null, prefs: {}, view: null, mem: false, saveFail: false, bad: 0, fakeNow: null };
  function nowDate() { return S.fakeNow ? S.fakeNow.slice(0, 10) : C.today(); }
  function nowTime() { if (S.fakeNow && S.fakeNow.length >= 16) return S.fakeNow.slice(11, 16); var d = new Date(); return C.pad2(d.getHours()) + ':' + C.pad2(d.getMinutes()); }
  function emptyDoc() { return { v: 1, rev: '', usdKrw: null, items: [], people: {} }; }
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { S.mem = true; return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { if (e && /quota/i.test(e.name || '')) S.saveFail = true; else S.mem = true; return false; } }
  function exportDoc() { var d = C.clone(S.doc); d.v = 1; d.rev = String(Date.now()); return d; }
  function isEx(x) { return String(x.id).indexOf('ex-') === 0; }
  function addWish(doc, more) { (more || []).forEach(function (w) { doc.wish = doc.wish || []; if (doc.wish.indexOf(w) < 0) doc.wish.push(w); }); }
  function mineDoc() { var d = exportDoc(); dropExample(d); return d; } // 예시를 뺀 내 것
  function save() {
    var ok = lsSet(KEY, JSON.stringify(S.doc));
    if (ok) S.saveFail = false;
    lsSet(PREF, JSON.stringify(S.prefs));
    return ok;
  }
  function savePrefs() { lsSet(PREF, JSON.stringify(S.prefs)); }
  function snapshot() { // 하루에 한 번, 바꾸기 전 모습을 남겨 둔다 (사흘 치)
    var day = nowDate(), list = [];
    try { list = JSON.parse(lsGet(SNAP) || '[]'); } catch (e) {}
    if (!Array.isArray(list)) list = [];
    if (list.length && list[0].day === day) return;
    var mine = mineDoc(); // 예시는 되돌릴 거리가 아니라서 빼고 남긴다
    if (!mine.items.length) return;
    list.unshift({ day: day, doc: mine });
    lsSet(SNAP, JSON.stringify(list.slice(0, 3)));
  }
  function load() {
    var seed = null, local = null, r;
    try { seed = JSON.parse($('seed').textContent || 'null'); } catch (e) {}
    try { local = JSON.parse(lsGet(KEY) || 'null'); } catch (e) {}
    try { S.prefs = JSON.parse(lsGet(PREF) || '{}') || {}; } catch (e) { S.prefs = {}; }
    if (!C.isObj(S.prefs)) S.prefs = {};
    S.doc = emptyDoc();
    if (local && seed && local.example) { // 예시만 있던 달력이면 새로 받은 것으로 바꾼다
      local.items = Array.isArray(local.items) ? local.items.filter(function (x) { return x && !isEx(x); }) : []; delete local.example;
      if (!local.items.length) local = null;
    }
    if (local) { r = C.readDoc(local); if (r) { S.doc = r.doc; S.bad += r.bad; } }
    if (seed) {
      r = C.readDoc(seed);
      if (r) {
        var seen = S.prefs.seeds || [];
        if (!local) { S.doc = r.doc; S.bad += r.bad; }
        else if (r.doc.rev && seen.indexOf(r.doc.rev) < 0) { // 새로 만든 달력 파일: 기기에만 있는 것은 지키고 합친다
          C.mergeItems(S.doc, r.doc.items); S.bad += r.bad;
          if (r.doc.usdKrw) S.doc.usdKrw = r.doc.usdKrw;
          addWish(S.doc, r.doc.wish);
          Object.keys(r.doc.people).forEach(function (n) { if (!S.doc.people[n]) S.doc.people[n] = r.doc.people[n]; });
        }
        if (r.doc.rev && seen.indexOf(r.doc.rev) < 0) { seen.push(r.doc.rev); S.prefs.seeds = seen.slice(-20); }
        save();
      }
    }
    if (!S.prefs.hide) S.prefs.hide = {};
  }
  /* 바꾸는 일은 모두 여기를 지난다. 되돌릴 수 있게 앞 모습을 들고 있는다. */
  var OWN_KEYS = ['title', 'type', 'date', 'time', 'end', 'place', 'repeat', 'prep', 'prepDue', 'fee', 'pass', 'amount', 'currency', 'trialEnds', 'memo', 'host', 'color', 'with'];
  function realOnly(x) { // 예시에 들어 있던 지난 기록은 내 기록이 아니다. 내가 남긴 것만 둔다
    var e = exampleItems(nowDate()).map(C.tidy).filter(function (y) { return y && y.id === x.id; })[0]; if (!e) return;
    ['went', 'got', 'used', 'came', 'notes'].forEach(function (k) { Object.keys(e[k] || {}).forEach(function (d) { if (x[k] && JSON.stringify(x[k][d]) === JSON.stringify(e[k][d])) delete x[k][d]; }); });
  }
  function settleExample(before, fresh) { // 내 것을 새로 넣으면 예시를 치우고, 예시를 고치면 그것만 내 것으로 삼는다
    if (fresh && S.doc.items.some(function (x) { return !isEx(x); })) { dropExample(S.doc); return ' 예시는 치웠어요.'; }
    var old = {}; before.items.forEach(function (x) { old[x.id] = x; });
    S.doc.items.forEach(function (x) { var o = old[x.id]; if (isEx(x) && o && OWN_KEYS.some(function (k) { return JSON.stringify(x[k]) !== JSON.stringify(o[k]); })) { realOnly(x); x.id = C.uid(x.kind); } });
    if (!S.doc.items.some(isEx)) delete S.doc.example;
    return '';
  }
  function commit(fn, msg, quiet, fresh) {
    var before = C.clone(S.doc), beforeN = S.prefs.changes || 0;
    snapshot();
    fn(S.doc);
    var also = S.doc.example ? settleExample(before, fresh) : '';
    if (msg && also) msg = msg.replace(/[.\s]*$/, '.') + also;
    S.prefs.changes = beforeN + 1;
    var ok = save();
    render();
    if (msg) toast(msg, quiet ? null : function () { S.doc = before; S.prefs.changes = beforeN; save(); render(); toast('되돌렸어요'); });
    if (!ok && S.saveFail) toast('저장할 자리가 모자라요. 설정에서 파일로 저장해 두세요.');
    return ok;
  }
  function byId(id) { for (var i = 0; i < S.doc.items.length; i++) if (S.doc.items[i].id === id) return S.doc.items[i]; return null; }

  /* 처음 온 사람이 둘러볼 예시. 오늘에 맞춰 날짜를 만든다. */
  function exampleItems(now) {
    var d = function (n) { return C.addDays(now, n); }, m = C.ym(now), pm = C.shiftYM(m, -1), ppm = C.shiftYM(m, -2);
    var used = {}; used[ppm] = false; used[pm] = false;
    var ok = {}; ok[pm] = true;
    var bookStart = C.nthOf(+ppm.slice(0, 4), +ppm.slice(5), 6, 2) || d(-60), went = {};
    C.occ(C.tidy({ kind: 'meet', title: 'x', date: bookStart, repeat: 'monthlyNth' }), bookStart, d(-1)).forEach(function (o) { went[o.date] = true; });
    var bookGot = {}, bd = Object.keys(went).sort(); if (bd.length) bookGot[bd[bd.length - 1]] = '같은 책을 읽고도 다들 다른 문장에 줄을 그었다';
    return [
      { id: 'ex-book', kind: 'meet', type: 'book', title: '트레바리 독서모임', date: bookStart, time: '15:00', end: '18:40', place: '강남 아지트', repeat: 'monthlyNth', prep: '책 읽고 독후감 쓰기', went: went, pass: { amount: 240000, from: bookStart, until: C.addDays(bookStart, 115) }, got: bookGot },
      { id: 'ex-run', kind: 'meet', type: 'run', title: '러닝크루', date: d(-((C.dow(now) + 4) % 7) - 28), time: '20:00', place: '여의나루역 2번 출구', repeat: 'biweekly', went: (function () { var o = {}, s = -((C.dow(now) + 4) % 7) - 28; for (; s < 0; s += 14) o[d(s)] = true; return o; })(), got: (function () { var o = {}; o[d(-((C.dow(now) + 4) % 7) - 28)] = '처음으로 5km를 안 쉬고 뛰었다'; return o; })() },
      { id: 'ex-film', kind: 'meet', type: 'etc', title: '영화 모임', date: d(4), time: '19:30', place: '연남동', repeat: 'none', prep: '이번 달 영화 보고 오기', fee: 10000 },
      { id: 'ex-eng', kind: 'meet', type: 'study', title: '영어 스터디', date: d(-((C.dow(now) + 1) % 7) - 21), time: '10:00', place: '온라인', repeat: 'biweekly' },
      { id: 'ex-video', kind: 'sub', title: '넷플릭스', amount: 17000, currency: 'KRW', date: monthAgo(d(2), 3), repeat: 'monthly', used: used },
      { id: 'ex-music', kind: 'sub', title: '스포티파이', amount: 10900, currency: 'KRW', date: monthAgo(d(9), 5), repeat: 'monthly', used: ok },
      { id: 'ex-ai', kind: 'sub', title: '클로드', amount: 29000, currency: 'KRW', date: monthAgo(d(5), 2), repeat: 'monthly', used: ok },
      { id: 'ex-draw', kind: 'sub', title: '노션', amount: 14000, currency: 'KRW', date: d(7), repeat: 'monthly', trialEnds: d(6) },
      { id: 'ex-cloud', kind: 'sub', title: '드롭박스', amount: 144000, currency: 'KRW', date: monthAgo(d(40), 12), repeat: 'yearly' }
    ];
    function monthAgo(target, n) { // target에서 n달 전 같은 날(없으면 28일)
      var p = C.parts(target), y = p[0], mo = p[1] - n; while (mo < 1) { mo += 12; y--; }
      return C.iso(y, mo, Math.min(p[2], C.dim(y, mo)));
    }
  }

  // ───────────────────────── 큰 숫자
  var heroPrev = '', capPrev = '';
  function moneyParts(t) { // {main:'66,900', unit:'원', plus:'+ $20'}
    var rate = S.doc.usdKrw;
    if (t.usd && rate) return { main: Math.round(t.krw + t.usd * rate).toLocaleString('en-US'), unit: '원', plus: '' };
    if (t.usd && !t.krw) return { main: C.usd(t.usd).slice(1), unit: '', pre: '$', plus: '' };
    return { main: Math.round(t.krw).toLocaleString('en-US'), unit: '원', plus: t.usd ? '+ ' + C.usd(t.usd) : '' };
  }
  function heroMode() { return S.prefs.hero || (S.doc.items.some(function (x) { return x.kind === 'sub'; }) ? 'money' : 'meet'); } // 구독이 없으면 0원 대신 모임 수
  function heroData() {
    var now = nowDate(), cur = C.ym(now), v = S.view, mo = +v.slice(5) + '월';
    var occ = C.month(S.doc, v), meets = occ.filter(function (o) { return o.kind === 'meet'; });
    var isCur = v === cur, past = v < cur;
    var money = C.monthMoney(S.doc, v, isCur ? now : null), left = isCur ? meets.filter(function (o) { return o.date >= now; }).length : meets.length;
    var mp = moneyParts(money);
    var capMoney = isCur ? '이번 달 더 나갈 돈' : past ? mo + '에 나간 돈' : mo + '에 나갈 돈';
    var capMeet = isCur ? '이번 달 남은 모임' : past ? mo + '에 있던 모임' : mo + '에 잡힌 모임';
    return { money: mp, moneyText: (mp.pre || '') + mp.main + mp.unit + (mp.plus ? ' ' + mp.plus : ''), meets: left, capMoney: capMoney, capMeet: capMeet, past: past, fee: money.fee, rate: money.usd && S.doc.usdKrw };
  }
  function renderHero(animate, dir) {
    var el = $('hero');
    document.body.classList.toggle('blank', !S.doc.items.length);
    if (!S.doc.items.length) { // 아직 아무것도 없을 때는 숫자 대신 이 달력이 해 주는 일을 먼저 보여 준다
      clear(el); heroPrev = '';
      el.appendChild(h('div', { class: 'hero-say' }, h('span', { text: '구독료 나가는 날' }), h('span', { text: '모임 가는 날' })));
      el.appendChild(h('div', { class: 'hero-cap', text: '모임 공지나 결제 문자를 붙여 넣으면 한 장에 모여요.' }));
      el.setAttribute('aria-label', '구독료 나가는 날, 모임 가는 날. 누르면 모임이나 구독을 넣습니다.');
      return;
    }
    var d = heroData(), mode = heroMode();
    var parts = mode === 'money' ? d.money : { main: String(d.meets), unit: '번', plus: '' };
    var text = (parts.pre || '') + parts.main, old = heroPrev;
    clear(el);
    var num = h('div', { class: 'hero-num num' + (text.length + (parts.plus ? parts.plus.length : 0) > 9 ? ' long' : '') });
    var i, off = old.length - text.length;
    for (i = 0; i < text.length; i++) {
      var ch = text.charAt(i), was = old.charAt(i + off);
      if (animate && /\d/.test(ch) && was !== ch && /\d/.test(was || 'x')) {
        var up = dir !== -1, dg = h('span', { class: 'dg roll' + (up ? '' : ' down') }, h('span', { text: up ? was : ch }), h('span', { text: up ? ch : was }));
        dg.firstChild.style.animationDelay = dg.lastChild.style.animationDelay = Math.min(160, (text.length - i) * 28) + 'ms';
        num.appendChild(dg);
      } else num.appendChild(h('span', { class: 'dg' }, h('span', { text: ch })));
    }
    if (parts.unit) num.appendChild(h('span', { class: 'u', text: parts.unit }));
    if (parts.plus) num.appendChild(h('span', { class: 'plus', text: parts.plus }));
    heroPrev = text;
    el.appendChild(num);
    var capT = mode === 'money' ? d.capMoney + (d.meets && !d.past ? '\u00a0· 모임 ' + d.meets + '번' : '') : d.capMeet, ex0 = S.doc.example ? '예시\u00a0· ' : '', cap = h('div', { class: 'hero-cap' + (animate && capT !== capPrev ? ' turn' : '') }, h('span', { text: ex0 + capT }), icon('swap'));
    capPrev = capT;
    el.appendChild(cap);
    var line = d.past ? recapLine(S.view) : mode === 'money' && d.rate ? '1달러 ' + Math.round(d.rate).toLocaleString('en-US') + '원으로 셈했어요' : mode === 'money' && d.fee ? '회비 ' + C.won(d.fee) + ' 포함' : '';
    if (S.doc.example) line = '구독료 나가는 날, 모임 가는 날을 한 장에 모아요'; // 처음 온 사람에게 무엇을 하는 달력인지 말한다
    el.appendChild(h('div', { class: 'hero-sub' + (S.doc.example ? ' what' : '') + (animate ? ' turn' : ''), text: line })); // 비어 있어도 자리는 지켜 달력이 오르내리지 않게 한다
    el.setAttribute('aria-label', (S.doc.example ? line + '. 예시. ' : '') + (mode === 'money' ? d.capMoney + ' ' + d.moneyText : d.capMeet + ' ' + d.meets + '번') + '. 누르면 ' + (mode === 'money' ? '모임 수' : '나갈 돈') + '로 바뀝니다.');
  }
  function wentCount(m) { return C.month(S.doc, m).filter(function (o) { return o.kind === 'meet' && (o.item.went[o.orig] === true || (o.item.came && o.item.came[o.orig])); }).length; }
  function recapLine(m) {
    var r = C.recap(S.doc, m, nowDate()), a = [];
    if (wentCount(m)) a.push('모임에 ' + wentCount(m) + '번 나갔어요');
    if (r.cut) a.push('구독 ' + r.cut + '개를 끊었어요');
    return a.join(', ');
  }
  function recapSentence(m) {
    var r = C.recap(S.doc, m, nowDate()), mo = +m.slice(5) + '월에는 ', a = [];
    if (wentCount(m)) a.push('모임에 ' + wentCount(m) + '번 나갔' + (r.cut ? '고' : '어요'));
    if (r.cut) { var sv = []; if (r.saved.krw) sv.push(C.won(r.saved.krw)); if (r.saved.usd) sv.push(C.usd(r.saved.usd)); a.push('구독 ' + r.cut + '개를 끊었어요. 1년이면 ' + sv.join(' + ') + '을 아껴요'); }
    return a.length ? mo + a.join(', ') : '';
  }

  // ───────────────────────── 달력 한 장
  var ringsBuilt = false;
  function buildRings() { if (ringsBuilt) return; ringsBuilt = true; var r = $('rings'), n = window.innerWidth < 380 ? 11 : 13; for (var i = 0; i < n; i++) r.appendChild(h('i', { class: 'ring' })); }
  function gridRange(m) { // 그 달 달력에 보이는 첫 날과 줄 수
    var ws = S.prefs.weekStart === 0 ? 0 : 1, first = m + '-01', lead = (C.dow(first) - ws + 7) % 7, p = C.parts(first);
    var rows = Math.ceil((lead + C.dim(p[0], p[1])) / 7);
    return { start: C.addDays(first, -lead), rows: rows, ws: ws };
  }
  function dayLabel(date, list) {
    var p = C.parts(date), meets = 0, subs = 0;
    list.forEach(function (o) { if (o.kind === 'meet') meets++; else subs++; });
    return p[1] + '월 ' + p[2] + '일 ' + C.DOW[C.dow(date)] + '요일' + (date === nowDate() ? ', 오늘' : '') + (meets ? ', 모임 ' + meets + '개' : '') + (subs ? ', 구독 ' + subs + '개' : '');
  }
  function buildPage(m) {
    var g = gridRange(m), now = nowDate(), end = C.addDays(g.start, g.rows * 7 - 1), by = {}, i;
    C.range(S.doc, g.start, end).forEach(function (o) { (by[o.date] || (by[o.date] = [])).push(o); });
    var page = h('div', { class: 'page', 'data-month': m });
    var todayBtn = m !== C.ym(now) ? h('button', { class: 'today-btn', type: 'button', text: '오늘', onclick: function () { goMonth(C.ym(nowDate())); } }) : null;
    page.appendChild(h('div', { class: 'mhead' },
      h('h1', { class: 'mtitle num' }, +m.slice(5) + '월', h('span', { text: m.slice(0, 4) })),
      h('div', { class: 'mnav' }, todayBtn,
        h('button', { type: 'button', 'aria-label': '지난달', onclick: function () { stepMonth(-1); } }, icon('left')),
        h('button', { type: 'button', 'aria-label': '다음 달', onclick: function () { stepMonth(1); } }, icon('right')))));
    var grid = h('div', { class: 'grid', role: 'grid', 'aria-label': m.slice(0, 4) + '년 ' + (+m.slice(5)) + '월' });
    grid.style.setProperty('--cell', (g.rows === 6 ? 47 : g.rows === 4 ? 66 : 56) + 'px');
    for (i = 0; i < 7; i++) { var wd = (g.ws + i) % 7; grid.appendChild(h('div', { class: 'dow' + (wd === 6 ? ' sat' : wd === 0 ? ' sun' : ''), text: C.DOW[wd], 'aria-hidden': 'true' })); }
    for (i = 0; i < g.rows * 7; i++) {
      var date = C.addDays(g.start, i), list = by[date] || [], w = C.dow(date), out = C.ym(date) !== m;
      var cls = 'day' + (out ? ' out' : '') + (w === 6 ? ' sat' : w === 0 ? ' sun' : '') + (date === now ? ' today' : '') + (list.length && !out ? ' has' + (list.length === 2 ? ' two' : list.length > 2 ? ' two many' : '') : '') + (date < now ? ' past' : '');
      var cell = h('button', { class: cls, type: 'button', 'data-date': date, 'aria-label': dayLabel(date, list), tabindex: (date === now && !out) || (C.ym(now) !== m && date === m + '-01') ? '0' : '-1' });
      if (list.length && !out) {
        if (date < now && list.every(function (o) { return o.kind !== 'meet' || o.item.went[o.orig] === true || (o.item.came && o.item.came[o.orig]); })) cell.classList.add('done');
        var st = h('span', { class: 'stack' + (landing[date] ? ' wait' : '') });
        list.slice(0, list.length > 2 ? 1 : 2).forEach(function (o) {
          var b = badge(o.item, o.kind, o.kind === 'meet' ? C.whoAt(o.item, o.orig) : null);
          if (o.kind === 'meet' && o.item.went[o.orig] === false) b.classList.add('off');
          if (o.kind === 'pay' && o.free) b.classList.add('off');
          st.appendChild(b);
        });
        if (list.length > 2) st.appendChild(badge(list.length - 1, 'more'));
        cell.appendChild(st);
      }
      cell.appendChild(h('span', { class: 'dn num', text: String(C.parts(date)[2]) }));
      grid.appendChild(cell);
    }
    page.appendChild(grid);
    return page;
  }
  function currentPage() { return $('pad').querySelector('.page'); }
  function renderPad() {
    buildRings();
    var pad = $('pad'), old = currentPage(), focusDate = doc0.activeElement && doc0.activeElement.getAttribute ? doc0.activeElement.getAttribute('data-date') : null;
    var page = buildPage(S.view);
    if (old) pad.replaceChild(page, old); else pad.appendChild(page);
    if (focusDate) { var f = page.querySelector('[data-date="' + focusDate + '"]'); if (f) f.focus(); }
    return page;
  }

  // ───────────────────────── 지금 할 한 가지
  function hidden(key) {
    var d = S.prefs.hide[key]; if (!d) return false;
    var keep = /^see:/.test(key) ? 21 : /^used:/.test(key) ? 3 : /^recap:/.test(key) ? 400 : 1;
    return C.diffDays(d, nowDate()) < keep;
  }
  function thingsNow() {
    var list = C.things(S.doc, nowDate()).filter(function (t) { return !hidden(t.key); });
    var pm = C.shiftYM(C.ym(nowDate()), -1), rk = 'recap:' + pm;
    if (!hidden(rk) && S.recapNow) { var rs = recapSentence(pm); if (rs) list.unshift({ key: rk, kind: 'recap', text: rs, month: pm }); }
    return list;
  }
  function linkRow(b, t, s, fn) { return h('button', { class: 'row', type: 'button', onclick: fn }, b, h('span', { class: 'row-main' }, h('span', { class: 'row-t', text: t }), h('span', { class: 'row-s', text: s })), h('span', { class: 'row-r go' }, icon('right'))); }
  function brandTile(bg, fg, path) {
    var b = h('span', { class: 'bd sub brand' + (bg === '#fff' ? ' white' : '') }); b.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="' + path + '"/></svg>';
    b.style.setProperty('--c', bg); b.style.color = fg; return b;
  }
  function openThing(t) {
    if (t.kind === 'sub') openSub(t.id);
    else if (t.kind === 'meet') openMeet(t.id, t.orig, /^got:/.test(t.key) ? '.got' : '');
    else if (t.kind === 'recap') goMonth(t.month);
  }
  var showThings = false, thingsEl = null, wideQ = { matches: false };
  function shownThings() { // 오늘·내일 모임은 바로 아래 '다가오는 일' 맨 위에 있으니 여기서는 뺀다
    return thingsNow().filter(function (t) { return t.kind !== 'person' && !/^(today|tom):/.test(t.key); });
  }
  /* 빈 달력에서 바로 고르는 스티커. 누르면 이름이 적힌 채로 넣기 창이 열린다 */
  var STARTERS = '넷플릭스 유튜브 스포티파이 클로드 독서모임/book 러닝크루/run 스터디/study 영화 모임/etc'.split(' ').map(function (s) { s = s.split('/'); return { kind: s[1] ? 'meet' : 'sub', title: s[0].replace(' ', ' '), type: s[1] }; });
  function renderSlip() {
    var box = clear($('slip-box')), list = shownThings();
    if (wideQ.matches && S.doc.items.length) box = h('div'); // 넓은 화면에서는 오른쪽 맨 위에 둔다
    thingsEl = null;
    if (!S.doc.items.length) {
      var tile = function (x) { return h('button', { class: 'pick1', type: 'button', 'aria-label': x.title + ' 넣기', onclick: function () { openAdd({ manual: true, kind: x.kind, title: x.title, type: x.type }); } }, badge(x, x.kind === 'sub' ? 'pay' : 'meet'), h('span', { text: x.title })); };
      box.appendChild(h('div', { class: 'sec-h things-h' }, h('h2', { text: '뭐부터 넣을까요?' })));
      box.appendChild(h('div', { class: 'card starter' }, STARTERS.map(tile)));
      box.appendChild(h('div', { class: 'first' }, h('button', { class: 'st-ex', type: 'button', text: '예시로 먼저 둘러보기', onclick: loadExample })));
      return;
    }
    if (!list.length || S.view !== C.ym(nowDate())) return; // 다른 달을 볼 때는 그 달 일정이 먼저
    box.appendChild(h('div', { class: 'sec-h things-h' }, h('h2', { text: '챙길 것' })));
    var card = h('div', { class: 'card things' }), n = showThings ? list.length : Math.min(2, list.length);
    list.slice(0, n).forEach(function (t) {
      var b = t.kind === 'person' ? badge(t.name, 'person') : t.kind === 'recap' ? h('span', { class: 'bd meet', style: '--c:#30A46C' }, icon('check', 2.6)) : badge(byId(t.id) || { kind: 'meet', type: 'etc', title: '' }, t.kind === 'sub' ? 'pay' : 'meet');
      var use = /^used:/.test(t.key) || /^(pay|cut):/.test(t.key) && byId(t.id).used[C.ym(nowDate())] === undefined ? function (v) { return function () { commit(function () { byId(t.id).used[C.ym(nowDate())] = v; }, byId(t.id).title + ', ' + usedWord() + (v ? '에 썼다고 적었어요' : '에 안 썼다고 적었어요')); }; } : null;
      card.appendChild(h('div', { class: 'thing' + (use ? ' yn' : '') },
        h('button', { class: 'row', type: 'button', onclick: function () { openThing(t); } }, b, h('span', { class: 'row-main' }, h('span', { class: 'row-t wrap', text: t.text.replace('이번 달에', usedWord() + '에') }))),
        h('button', { class: 'slip-x', type: 'button', 'aria-label': '이 알림 넘기기', onclick: function () { S.prefs.hide[t.key] = nowDate(); savePrefs(); renderSlip(); renderMore(); } }, icon('x')),
        use ? h('div', { class: 'thing-b' }, h('button', { type: 'button', text: '썼어요', 'aria-label': t.text + ' 썼어요', onclick: use(true) }), h('button', { type: 'button', text: '안 썼어요', 'aria-label': t.text + ' 안 썼어요', onclick: use(false) })) : null));
    });
    if (list.length > n) card.appendChild(h('button', { class: 'fold', type: 'button', text: '챙길 것 ' + (list.length - n) + '개 더', onclick: function () { showThings = true; renderSlip(); renderMore(); } }));
    box.appendChild(card); thingsEl = card;
  }
  function usedWord() { var m = C.ym(nowDate()); return S.view && S.view !== m ? +m.slice(5) + '월' : '이번 달'; } // 다른 달을 보는 중이면 어느 달을 묻는지 적는다
  function renderNotices() {
    var box = clear($('notices'));
    var ex = $('ex-chip'); if (ex) ex.remove();
    if (S.doc.example) doc0.querySelector('.top').appendChild(h('button', { id: 'ex-chip', class: 'ex-chip', type: 'button', text: '예시 비우기', onclick: clearExample }));
    var wt = clear($('back-ask')); if (waiting()) wt.appendChild(h('div', { class: 'back-ask' }, h('span', { text: 'Claude에게 읽히던 글이 있어요' }), h('button', { type: 'button', text: '받은 답 붙이기', onclick: function () { openAdd(); } }), h('button', { type: 'button', text: '그만두기', onclick: function () { held = null; setWait(''); } })));
    if (S.mem) wt.appendChild(h('div', { class: 'notice bad', role: 'alert' }, h('span', { text: '이 창을 닫으면 바꾼 내용이 사라져요.' }), h('button', { type: 'button', text: '파일로 저장', onclick: function () { openMove(); } })));
    else if (S.saveFail) wt.appendChild(h('div', { class: 'notice bad', role: 'alert' }, h('span', { text: '저장할 자리가 모자라 저장하지 못했어요. 지금 파일로 남겨 주세요.' }), h('button', { type: 'button', text: '파일로 저장', onclick: function () { openMove(); } })));
    else if (!S.doc.example && S.doc.items.length >= 3 && (S.prefs.changes || 0) >= 12 && (!S.prefs.backupAt || C.diffDays(S.prefs.backupAt, nowDate()) >= 14) && !hidden('backup'))
      box.appendChild(h('div', { class: 'notice' }, h('span', { text: S.prefs.backupAt ? '따로 저장해 둔 지 ' + C.diffDays(S.prefs.backupAt, nowDate()) + '일 됐어요.' : '아직 한 번도 따로 저장하지 않았어요.' }), h('button', { type: 'button', text: '저장해 두기', onclick: function () { openMove(); } })));
    if (S.bad) box.appendChild(h('div', { class: 'notice' }, h('span', { text: '읽지 못한 것이 ' + S.bad + '개 있어요. 나머지는 그대로 넣었어요.' }), h('button', { type: 'button', text: '알겠어요', onclick: function () { S.bad = 0; renderNotices(); } })));
  }

  // ───────────────────────── 아래 목록
  function rowFor(o, now, day) {
    var it = o.item, s, r, warn = false;
    if (o.kind === 'meet') {
      var who = C.whoAt(it, o.orig);
      s = [day ? null : shortDate(o.date), o.time ? C.korT(o.time) : null, o.place || null, who.length > 2 && !it.host ? who.join(', ') : null, it.notes[o.orig]];
      r = it.fee ? h('span', { class: 'num', text: feeT(it) }) : null;
    } else if (o.kind === 'trial') { s = [day ? null : shortDate(o.date), '무료 체험이 끝나요']; warn = o.date >= now && C.diffDays(now, o.date) <= 3; r = h('span', { class: 'chip warn', text: '체험 끝' }); }
    else {
      var un = C.unused(it);
      s = [day ? null : shortDate(o.date), o.free ? '무료 체험 중' : it.repeat === 'yearly' ? '1년에 한 번' : '매달', un >= 2 ? C.monthsWord(un) + '째 안 씀' : null];
      warn = un >= 2;
      r = h('span', { class: 'num', text: o.free ? '0원' : C.money(o.amount, it.currency) });
    }
    return h('button', { class: 'row', type: 'button', onclick: function () { if (o.kind === 'meet') openMeet(it.id, o.orig); else openSub(it.id); } },
      badge(it, o.kind, o.kind === 'meet' ? C.whoAt(it, o.orig) : null),
      h('span', { class: 'row-main' }, h('span', { class: 'row-t', text: o.kind === 'meet' ? meetName(it, C.whoAt(it, o.orig)) : it.title }), h('span', { class: 'row-s' + (warn ? ' warn' : '') }, dots(s))),
      r ? h('span', { class: 'row-r' }, r) : null);
  }
  /* 다가오는 모임은 시각이 크게 보이는 카드 한 장으로 */
  function logFor(o) {
    var it = o.item, p = C.parts(o.date), who = C.whoAt(it, o.orig), name = meetName(it, who), t = o.time ? o.time.split(':') : null, n;
    if (t) n = h('span', { class: 'log-n' }, h('small', { text: +t[0] < 12 ? '오전' : '오후' }), String(+t[0] % 12 || 12), h('i'), t[1]);
    else n = h('span', { class: 'log-n' }, String(p[2]), h('small', { style: 'margin:0 0 0 5px', text: '일' }));
    var b = h('button', { class: 'log num', type: 'button', 'aria-label': [shortDate(o.date), o.time ? C.korT(o.time) : '', name, o.place || ''].filter(Boolean).join(', '), onclick: function () { openMeet(it.id, o.orig); } },
      h('span', { class: 'log-g', 'aria-hidden': 'true' }, icon(glyph(it), 2.2)), h('span', { class: 'log-d', text: shortDate(o.date) }), it.fee ? h('span', { class: 'log-f', text: feeT(it) }) : null, n, h('span', { class: 'log-t', text: name }),
      o.place || it.notes[o.orig] ? h('span', { class: 'log-p', text: [o.place, it.notes[o.orig]].filter(Boolean).join('\u00a0· ') }) : null);
    b.style.setProperty('--c', deepOf(it)); return b;
  }
  function shortDate(d) { var p = C.parts(d); return p[1] + '월 ' + p[2] + '일 (' + C.DOW[C.dow(d)] + ')'; }
  function section(title, right) { var s = h('section', { class: 'sec' }); s.appendChild(h('div', { class: 'sec-h' }, h('h2', { text: title }), right || null)); return s; }
  /* 가운뎃점으로 잇는 말. 줄이 바뀌면 점이 줄 앞이나 끝에 홀로 남지 않는다 */
  function dots(a) { return h('span', { class: 'pts' }, h('span', null, a.filter(Boolean).map(function (x) { return h('span', { text: x }); }))); }
  var showPast = false, showAllUp = false, openSec = {};
  function renderMore() {
    var box = clear($('more')), now = nowDate(), cur = C.ym(now), isCur = S.view === cur, sec, card;
    if (!S.doc.items.length) { box.appendChild(h('div', { class: 'foot', text: '가입도 설치도 없어요. 적은 내용은 내 기기에만 남아요.' })); return; }
    if (wideQ.matches && thingsEl && isCur) box.appendChild(thingsEl);
    var inThings = {}; shownThings().slice(0, showThings ? 99 : 2).forEach(function (t) { if (t.kind === 'sub') inThings[t.id] = 1; });
    // 다가오는 것 / 그 달 것
    var list, title;
    if (isCur) { list = C.range(S.doc, now, C.addDays(now, 42)).filter(function (o) { return o.kind === 'meet' || !inThings[o.item.id] || C.diffDays(now, o.date) > 3; }); title = '다가오는 일'; }
    else { list = C.month(S.doc, S.view); title = (+S.view.slice(5)) + '월'; }
    sec = section(title);
    if (!list.length) sec.appendChild(h('div', { class: 'card' }, h('div', { class: 'empty', text: isCur ? '앞으로 여섯 주 동안 잡힌 게 없어요.' : '이 달에는 아무것도 없어요.' })));
    else {
      var groups = [], gname = function (d) {
        if (!isCur) return '';
        var n = C.diffDays(now, d), mon = C.addDays(now, -((C.dow(now) + 6) % 7)), wk = Math.floor(C.diffDays(mon, d) / 7);
        return n === 0 ? '오늘' : n === 1 ? '내일' : wk === 0 ? '이번 주' : wk === 1 ? '다음 주' : '다음 주 이후';
      };
      var shown = showAllUp || !isCur ? list : list.slice(0, 4);
      shown.forEach(function (o) { var g = gname(o.date); if (!groups.length || groups[groups.length - 1].name !== g) groups.push({ name: g, rows: [] }); groups[groups.length - 1].rows.push(o); });
      groups.forEach(function (g) {
        if (g.name) sec.appendChild(h('div', { class: 'grp', text: g.name }));
        var c2 = null; g.rows.forEach(function (o) {
          if (isCur && o.kind === 'meet') { c2 = null; sec.appendChild(logFor(o)); return; }
          if (!c2) sec.appendChild(c2 = h('div', { class: 'card' })); c2.appendChild(rowFor(o, now));
        });
      });
      if (shown.length < list.length) sec.appendChild(h('button', { class: 'fold', type: 'button', text: '앞으로 6주 일정 ' + (list.length - shown.length) + '개 더 보기', onclick: function () { showAllUp = true; renderMore(); } }));
    }
    if (isCur) { // 이번 달에 지나간 것
      var past = C.range(S.doc, cur + '-01', C.addDays(now, -1));
      if (past.length) {
        sec.appendChild(h('button', { class: 'fold', type: 'button', 'aria-expanded': String(showPast), text: showPast ? '지나간 것 접기' : '이번 달에 지나간 것 ' + past.length + '개', onclick: function () { showPast = !showPast; renderMore(); } }));
        if (showPast) { var c3 = h('div', { class: 'card' }); past.reverse().forEach(function (o) { c3.appendChild(rowFor(o, now)); }); sec.appendChild(c3); }
      }
    }
    box.appendChild(sec);
    // 모임
    var clubs = S.doc.items.filter(function (it) { return it.kind === 'meet'; }).map(function (it) { return { it: it, next: C.range({ items: [it], people: {} }, now, C.addDays(now, 400))[0] }; }).filter(function (x) { return x.next; }).sort(function (x, y) { return x.next.date < y.next.date ? -1 : 1; });
    function folded(key, name, sum) { // 한 줄로 접어 둔 묶음
      var on = !!openSec[key], s = h('section', { class: 'sec ' + key });
      s.appendChild(h('button', { class: 'sec-h tog', type: 'button', 'aria-expanded': String(on), onclick: function () { openSec[key] = !on; renderMore(); } }, h('h2', { text: name }), h('span', { class: 'num' }, sum, icon(on ? 'down' : 'right'))));
      return on ? s : (box.appendChild(s), null);
    }
    if (clubs.length && (sec = folded('ppl', '다가오는 모임', clubs.length + '개'))) {
      card = h('div', { class: 'card' });
      clubs.forEach(function (x) {
        card.appendChild(h('button', { class: 'row', type: 'button', onclick: function () { openMeet(x.it.id, x.next.orig); } }, badge(x.it, 'meet'),
          h('span', { class: 'row-main' }, h('span', { class: 'row-t', text: x.it.title }), h('span', { class: 'row-s', text: x.it.repeat === 'none' ? shortDate(x.next.date) + (x.next.time ? '\u00a0· ' + C.korT(x.next.time) : '') : C.repeatText(x.it) + (x.next.time ? ' ' + C.korT(x.next.time) : '') + '\u00a0· 다음 ' + shortDate(x.next.date) })),
          x.it.fee ? h('span', { class: 'row-r num', text: feeT(x.it) }) : null));
      });
      sec.appendChild(card); box.appendChild(sec);
    }
    // 구독
    var subs = S.doc.items.filter(function (it) { return it.kind === 'sub'; });
    var perMonth = { krw: 0, usd: 0 }, live = subs.filter(function (it) { return C.active(it, now); });
    live.forEach(function (it) { perMonth[it.currency === 'USD' ? 'usd' : 'krw'] += C.yearCost(it) / 12; });
    var pm0 = moneyParts(perMonth);
    if (subs.length && (sec = folded('subs', '구독', live.length + '개\u00a0· 한 달 ' + (pm0.pre || '') + pm0.main + pm0.unit + (pm0.plus ? ' ' + pm0.plus : '')))) {
      card = h('div', { class: 'card' });
      subs.slice().sort(function (a, b) { return (C.active(b, now) - C.active(a, now)) || (C.unused(b) - C.unused(a)) || a.title.localeCompare(b.title, 'ko'); }).forEach(function (it) {
        var act = C.active(it, now), un = C.unused(it), nx = act ? C.nextOf(it, now) : null, st;
        if (!act) st = h('span', { class: 'chip', text: '끊음' });
        else if (un >= 2) st = h('span', { class: 'chip warn', text: C.monthsWord(un) + '째 안 씀' });
        else if (it.used[C.ym(now)] === true) st = h('span', { class: 'chip ok', text: '이번 달 씀' });
        card.appendChild(h('button', { class: 'row', type: 'button', onclick: function () { openSub(it.id); } }, (function () { var b = badge(it, 'pay'); if (!act) b.classList.add('off'); return b; })(),
          h('span', { class: 'row-main' }, h('span', { class: 'row-t', text: it.title }), h('span', { class: 'row-s num' }, dots([C.money(C.priceOn(it, nx ? nx.date : now), it.currency), it.repeat === 'yearly' ? '1년에 한 번' : '매달', nx && nb('다음 ' + shortDate(nx.date))]))),
          st ? h('span', { class: 'row-r' }, st) : null));
      });
      if (live.length) { var pm = moneyParts(perMonth), py = moneyParts({ krw: perMonth.krw * 12, usd: perMonth.usd * 12 }); card.appendChild(h('div', { class: 'sum num', text: '한 달에 ' + (pm.pre || '') + pm.main + pm.unit + (pm.plus ? ' ' + pm.plus : '') + '쯤, 1년이면 ' + (py.pre || '') + py.main + py.unit + (py.plus ? ' ' + py.plus : '') + '이에요.' })); }
      sec.appendChild(card); box.appendChild(sec);
    }
    var yb = C.yearBook(S.doc, now.slice(0, 4), now); // 올해: 다녀온 것이 하나라도 있을 때
    if (yb.went || (S.doc.wish || []).length) {
      sec = section(yb.year + '년');
      sec.appendChild(h('button', { class: 'year', type: 'button', onclick: function () { openYear(yb.year); } },
        h('span', { class: 'year-n num' }, h('b', { text: String(yb.went) }), h('span', { text: '번 나갔고' })),
        h('span', { class: 'year-n num' }, h('b', { text: String(yb.lines.length) }), h('span', { text: '줄 남겼어요' })),
        yb.lines[0] ? h('span', { class: 'year-q', text: '“' + yb.lines[0].text + '”' }) : h('span', { class: 'year-q none', text: '다녀온 모임을 열면 한 줄을 남길 수 있어요' }),
        h('span', { class: 'year-s' }, yb.clubs.slice(0, 5).map(function (c) { return badge(c.item, 'meet'); }))));
      box.appendChild(sec);
    }
    // 밖으로 이어지는 길
    box.appendChild(h('section', { class: 'sec link-sec' }, h('div', { class: 'sec-h' }, h('h2', { text: '다른 곳으로 보내기' })), h('div', { class: 'card' },
      linkRow(brandTile('#fff', '#4285F4', GCAL), '구글 캘린더로 보내기', '모임과 결제일을 옮겨 넣어요', function () { openGoogle(); }))));
    box.appendChild(h('div', { class: 'foot', text: '적은 내용은 내 기기에만 남아요.' }));
  }

  if (wideQ.addEventListener) wideQ.addEventListener('change', function () { if (S.doc) render(); });
  function render() {
    renderHero(false); renderPad(); renderSlip(); renderNotices(); renderMore();
  }

  // ───────────────────────── 종이 넘기기
  /* 종이를 가로 띠 여러 개로 잘라, 띠마다 3차원으로 세워 말린 모양을 만든다.
     p=0: 그대로 걸려 있음 → p=1: 고리 뒤로 완전히 넘어감. 손가락으로 끌 때는 p를 그대로 따라간다. */
  var TILT0 = 5.2 * Math.PI / 180, TILT1 = 1.4 * Math.PI / 180; // 오른쪽 아래 모서리부터 들리고, 넘어갈수록 접는 선이 바로 선다
  var reduced = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var flip = null;
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function makeFlip(paper, W, H) {
    /* 세 겹으로 그린다.
       1) 아직 붙어 있는 평평한 부분: 종이 한 장을 접는 선까지만 보이게 자른 것
       2) 들려 올라가는 앞면: 글자가 보여야 하므로 가는 띠 여러 개를 3차원으로 세운다
       3) 뒷면·그림자·앞면 음영: canvas 한 장에 도형 하나씩으로 칠한다. 뒷면은 한 번에 칠하므로 이음선이 생길 수 없고 글자가 비치지 않는다. */
    var pad = $('pad'), PI = Math.PI, sinA, cosA, deg, Hs, nx, ny, quad;
    var XL = Math.ceil(H * Math.sin(TILT0)) + 6, WS = W + XL * 2, HF = Math.ceil(W * Math.sin(TILT0) + H) + 12;
    var P = 3000, cx = W / 2, cy = H / 2, DU = 3, HS = 6, K = 32, i;
    var rad = parseFloat(getComputedStyle(paper).borderTopLeftRadius) || 18;
    var padBox = pad.getBoundingClientRect(), mx = Math.max(6, Math.min(26, Math.floor(padBox.left) - 2)), myTop = Math.round(Math.min(300, H * 0.72)), myBot = 34;
    function prep(node) { node.removeAttribute('id'); node.style.width = W + 'px'; node.style.height = H + 'px'; node.setAttribute('aria-hidden', 'true'); node.querySelectorAll('[tabindex],button').forEach(function (b) { b.setAttribute('tabindex', '-1'); }); return node; }
    var flat = h('div', { class: 'flip-flat', 'aria-hidden': 'true', style: 'position:absolute;left:' + (-XL) + 'px;top:0;width:' + WS + 'px;height:' + HF + 'px;overflow:hidden;transform-origin:' + XL + 'px 0;will-change:transform' });
    var flatIn = h('div', { style: 'position:absolute;left:' + XL + 'px;top:0;transform-origin:0 0;will-change:transform' }, prep(paper.cloneNode(true)));
    flat.appendChild(flatIn);
    var root = h('div', { class: 'flip', 'aria-hidden': 'true', style: 'width:' + W + 'px;height:' + H + 'px;perspective:' + P + 'px' });
    var stage = h('div', { class: 'flip-stage' }), strips = [];
    for (i = 0; i < K; i++) {
      var face = h('div', { class: 'st-face', style: 'left:0;top:0;width:' + W + 'px;height:' + H + 'px' }, prep(paper.cloneNode(true)));
      var slide = h('div', { style: 'position:absolute;left:' + XL + 'px;top:0;will-change:transform' }, face);
      var st = h('div', { class: 'st', style: 'left:' + (-XL) + 'px;top:0;width:' + WS + 'px;height:' + (HS + 1.5) + 'px;visibility:hidden' }, slide);
      stage.appendChild(st); strips.push({ el: st, slide: slide, on: false });
    }
    root.appendChild(stage);
    var dpr = Math.min(3, window.devicePixelRatio || 1), cw = W + mx * 2, ch = H + myTop + myBot;
    var cv = h('canvas', { class: 'flip-cv', 'aria-hidden': 'true', width: Math.round(cw * dpr), height: Math.round(ch * dpr), style: 'left:' + (-mx) + 'px;top:' + (-myTop) + 'px;width:' + cw + 'px;height:' + ch + 'px' }), g = cv.getContext('2d');
    pad.appendChild(flat); pad.appendChild(root); pad.appendChild(cv);
    // 종이(모서리가 둥근 네모를 기울인 것)를 접는 선과 나란한 줄로 잘랐을 때의 왼쪽·오른쪽 끝
    var ix0 = rad, ix1 = W - rad, iy0 = rad, iy1 = H - rad;
    function tilt(a) {
      sinA = Math.sin(a); cosA = Math.cos(a); deg = a * 180 / PI; Hs = W * sinA + H * cosA; nx = sinA; ny = cosA;
      quad = [[ix0, iy0], [ix1, iy0], [ix1, iy1], [ix0, iy1]].map(function (q) { return [q[0] * cosA - q[1] * sinA, q[0] * sinA + q[1] * cosA]; });
      stage.style.transform = 'rotate(' + (-deg).toFixed(3) + 'deg)';
    }
    function inner(y) {
      var l = 1e9, r = -1e9, k2, a, b, t, x;
      for (k2 = 0; k2 < 4; k2++) {
        a = quad[k2]; b = quad[(k2 + 1) % 4];
        if ((a[1] - y) * (b[1] - y) > 0) continue;
        if (a[1] === b[1]) { l = Math.min(l, a[0], b[0]); r = Math.max(r, a[0], b[0]); continue; }
        t = (y - a[1]) / (b[1] - a[1]); x = a[0] + (b[0] - a[0]) * t; if (x < l) l = x; if (x > r) r = x;
      }
      return r >= l ? [l, r] : null;
    }
    function ext(v) {
      var l = 1e9, r = -1e9, n2 = 8, k2, t, w, e2;
      for (k2 = -n2; k2 <= n2; k2++) { t = rad * Math.sin(k2 / n2 * PI / 2); e2 = inner(v + t); if (!e2) continue; w = Math.sqrt(Math.max(0, rad * rad - t * t)); if (e2[0] - w < l) l = e2[0] - w; if (e2[1] + w > r) r = e2[1] + w; }
      return r > l ? [l, r] : null;
    }
    function proj(xs, y3, z) { var sc = P / (P - z), x = xs * cosA + y3 * sinA, y = -xs * sinA + y3 * cosA; return [mx + cx + (x - cx) * sc, myTop + cy + (y - cy) * sc]; }
    function poly(L, R) { g.beginPath(); var k2; g.moveTo(L[0][0], L[0][1]); for (k2 = 1; k2 < L.length; k2++) g.lineTo(L[k2][0], L[k2][1]); for (k2 = R.length - 1; k2 >= 0; k2--) g.lineTo(R[k2][0], R[k2][1]); g.closePath(); }
    function grad(pts, from, to, color) { // 접는 선과 나란한 띠 모양으로 밝기가 바뀌는 칠
      var d0 = pts[from].d, d1 = pts[to].d, k2, gr, step = Math.max(1, Math.floor((to - from) / 48)), last = -1, t;
      if (Math.abs(d1 - d0) < 0.5) return color(pts[from]);
      gr = g.createLinearGradient(nx * d0, ny * d0, nx * d1, ny * d1);
      for (k2 = from; k2 <= to; k2 += step) { t = (pts[k2].d - d0) / (d1 - d0); t = Math.max(last < 0 ? 0 : last, Math.min(1, t)); gr.addColorStop(t, color(pts[k2])); last = t; if (k2 !== to && k2 + step > to) k2 = to - step; }
      return gr;
    }
    function tint(s) { return [254 - 190 * s, 254 - 192 * s, 254 - 194 * s].map(Math.round).join(','); } // 흰 종이라 그늘도 맑은 회색
    function set(p) {
      p = Math.max(0, Math.min(1, p));
      var P1 = 0.68, e = Math.min(1, p / P1), q = p <= P1 ? 0 : (p - P1) / (1 - P1);
      tilt(TILT0 + (TILT1 - TILT0) * Math.min(1, e * 1.25));
      var c = (Hs + 4) * (1 - e), R = 15 + 24 * e, kk = 1 / (2 * PI * R * R), uPi = 2 * PI * R;
      var cap = H * 0.36 * (1 - 0.45 * q), Rb = 44, psi = q * (PI * 0.5 + 0.2), cp = Math.cos(psi), sp = Math.sin(psi);
      function thAt(u) { return u <= 0 ? 0 : u < uPi ? kk * u * u / 2 : u < uPi + cap ? PI : PI + (u - uPi - cap) / Rb; }
      function shadeAt(u) {
        var t = thAt(u) + psi, sn = Math.abs(Math.sin(t));
        return Math.cos(t) < 0 ? 0.03 + 0.055 * sn + (u >= uPi ? 0.015 * Math.min(1, (u - uPi) / (cap + 1)) : 0) : 0.15 * Math.pow(sn, 1.6);
      }
      // 1) 평평한 부분
      var cc = Math.max(0, Math.min(Hs, c)), dy = Math.min(Hs, cc + 1) - HF, rot = ' rotate(' + deg.toFixed(3) + 'deg)';
      flat.style.transform = 'rotate(' + (-deg).toFixed(3) + 'deg) translateY(' + dy.toFixed(2) + 'px)';
      flatIn.style.transform = 'translateY(' + (-dy).toFixed(2) + 'px)' + rot;
      flat.style.visibility = cc <= 0.5 ? 'hidden' : 'visible';
      // 들린 종이의 옆모습을 촘촘히 따라간다
      var pts = [], n = Math.max(0, Math.ceil((Hs - c) / DU)), Y = c, Z = 0, j, th, ex, u;
      for (j = 0; j <= n; j++) {
        u = j * DU; ex = ext(c + u);
        var ty = Y * cp - Z * sp, tz = Y * sp + Z * cp, sc = P / (P - tz);
        pts.push({ u: u, ty: ty, tz: tz, ex: ex, d: nx * (mx + cx * (1 - sc)) + ny * (myTop + cy * (1 - sc)) + sc * ty, L: ex ? proj(ex[0], ty, tz) : null, R: ex ? proj(ex[1], ty, tz) : null });
        th = thAt(u + DU / 2); pts[j].ang = th + psi; Y += DU * Math.cos(th); Z += DU * Math.sin(th);
      }
      // 2) 앞면 띠
      for (i = 0; i < K; i++) {
        var s = strips[i], a = pts[i * 2], b = pts[i * 2 + 2], show = false;
        if (a && b && a.ex) {
          var ang = Math.atan2(b.tz - a.tz, b.ty - a.ty), len = Math.sqrt((b.tz - a.tz) * (b.tz - a.tz) + (b.ty - a.ty) * (b.ty - a.ty));
          if (Math.cos(ang) > 0.2 && a.tz > -1) {
            show = true;
            s.el.style.transform = 'translate3d(0,' + a.ty.toFixed(2) + 'px,' + a.tz.toFixed(2) + 'px) rotateX(' + (ang * 180 / PI).toFixed(3) + 'deg) scaleY(' + (len / HS).toFixed(4) + ')';
            s.slide.style.transform = 'translateY(' + (-(c + a.u)).toFixed(2) + 'px)' + rot;
          }
        }
        if (show !== s.on) { s.el.style.visibility = show ? 'visible' : 'hidden'; s.on = show; }
      }
      // 3) canvas: 그림자 → 뒷면 → 앞면 음영
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cw, ch);
      var okP = function (t) { return t && t.ex && t.tz > -1; };
      var f0 = -1, f1 = -1, b0 = -1, b1 = -1, last = -1;
      for (j = 0; j <= n; j++) {
        var t = pts[j]; if (!okP(t)) { if (last >= 0) break; continue; }
        last = j;
        var cs = Math.cos(t.ang);
        if (cs > 0 && t.ang < PI / 2 + 0.001) { if (f0 < 0) f0 = j; f1 = j; }
        else if (cs <= 0 && t.ang < PI * 1.5 - 0.04) { if (b0 < 0) b0 = j; b1 = j; }
        else if (b0 >= 0) break;
      }
      if (f1 >= 0 && b0 === f1 + 1) b0 = f1; // 앞면과 뒷면이 만나는 줄은 함께 쓴다
      var end = Math.max(f1, b1), first = f0 >= 0 ? f0 : b0, k2, L = [], Rr = [];
      if (end > first && first >= 0) {
        // 그림자: 종이 모양을 화면 밖에 그리고 그림자만 제자리에 떨어뜨린 뒤, 종이 자리는 지운다
        for (k2 = first; k2 <= end; k2++) { L.push(pts[k2].L); Rr.push(pts[k2].R); }
        var lift = Math.min(1, (Hs - c) / 80), fadeS = 1 - q * q, off = 4000;
        g.save();
        g.shadowColor = 'rgba(0,0,0,' + (0.30 * lift * fadeS).toFixed(3) + ')'; g.shadowBlur = 20 * dpr; g.shadowOffsetX = off * dpr; g.shadowOffsetY = (9 + 5 * e) * dpr;
        g.translate(-off, 0); poly(L, Rr); g.fillStyle = '#000'; g.fill();
        g.restore();
        g.save(); g.globalCompositeOperation = 'destination-out'; poly(L, Rr); g.fillStyle = '#000'; g.fill(); g.restore();
      }
      if (b1 > b0 && b0 >= 0) {
        L = []; Rr = []; for (k2 = b0; k2 <= b1; k2++) { L.push(pts[k2].L); Rr.push(pts[k2].R); }
        poly(L, Rr);
        g.fillStyle = grad(pts, b0, b1, function (t2) { return 'rgb(' + tint(shadeAt(t2.u)) + ')'; });
        g.fill();
        g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.05)'; g.lineJoin = 'round'; g.stroke();
      }
      if (f1 > f0 && f0 >= 0) {
        L = []; Rr = []; for (k2 = f0; k2 <= f1; k2++) { L.push(pts[k2].L); Rr.push(pts[k2].R); }
        poly(L, Rr);
        // 가파르게 선 곳은 글자가 눌려 검은 찌꺼기처럼 보이므로 종이 색으로 덮는다
        g.fillStyle = grad(pts, f0, f1, function (t2) { var sn = Math.sin(thAt(t2.u) + psi), cov = Math.max(0, Math.min(1, (sn - 0.78) / 0.17)); cov = cov * cov * (3 - 2 * cov); return 'rgba(' + tint(shadeAt(t2.u)) + ',' + cov.toFixed(3) + ')'; });
        g.fill();
        g.fillStyle = grad(pts, f0, f1, function (t2) { var sn = Math.sin(thAt(t2.u) + psi), cov = Math.max(0, Math.min(1, (sn - 0.78) / 0.17)); return 'rgba(60,60,64,' + (shadeAt(t2.u) * (1 - cov * cov * (3 - 2 * cov))).toFixed(3) + ')'; });
        g.fill();
      }
      cv.style.opacity = q > 0.86 ? ((1 - q) / 0.14).toFixed(3) : '1';
    }
    function remove() { [root, flat, cv].forEach(function (n2) { if (n2.parentNode) n2.parentNode.removeChild(n2); }); }
    return { set: set, remove: remove };
  }
  /* 달을 바꾼다. dir 1이면 지금 장이 위로 넘어가고, -1이면 지난 장이 위에서 내려온다. */
  function startFlip(to, dir) {
    endFlip(true);
    var pad = $('pad'), cur = currentPage(), W = cur.offsetWidth, H = cur.offsetHeight, from = S.view, next = buildPage(to), f;
    if (dir === 1) { f = makeFlip(cur, W, H); f.set(0); pad.replaceChild(next, cur); }
    else { f = makeFlip(next, W, H); f.set(1); }
    flip = { f: f, dir: dir, from: from, to: to, next: next, p: dir === 1 ? 0 : 1, raf: 0 };
    return flip;
  }
  function endFlip(done) { // done: 넘김을 끝까지 마친다 / 아니면 원래 달로 되돌린다
    if (!flip) return;
    var fl = flip; flip = null;
    if (fl.raf) cancelAnimationFrame(fl.raf);
    var pad = $('pad'), cur = currentPage();
    if (done) { if (fl.dir === -1) pad.replaceChild(fl.next, cur); S.view = fl.to; }
    else { if (fl.dir === 1) pad.replaceChild(buildPage(fl.from), cur); S.view = fl.from; }
    fl.f.remove();
    if (done) { showAllUp = false; showPast = false; if (!fl.hero) renderHero(true, fl.dir); renderSlip(); renderMore(); say((+S.view.slice(5)) + '월'); }
  }
  function animateFlip(target, ms, then) {
    var fl = flip; if (!fl) return;
    var p0 = fl.p, t0 = 0;
    function tick(t) {
      if (flip !== fl) return;
      if (!t0) t0 = t;
      var x = Math.min(1, (t - t0) / ms), e = then === 'linear' ? x : ease(x);
      fl.p = p0 + (target - p0) * e; fl.f.set(fl.p);
      if (!fl.hero && (target === 1) === (fl.dir === 1) && x > (fl.dir === 1 ? 0.8 : 0.55)) { // 종이가 큰 숫자 위를 지나갈 때 숫자와 설명이 같이 바뀐다
        var v0 = S.view; S.view = fl.to; renderHero(true, fl.dir); S.view = v0; fl.hero = true;
      }
      if (x < 1) fl.raf = requestAnimationFrame(tick);
      else { fl.raf = 0; endFlip((target === 1) === (fl.dir === 1)); }
    }
    fl.raf = requestAnimationFrame(tick);
  }
  function goMonth(m) {
    if (!/^\d{4}-\d{2}$/.test(m)) return;
    if (flip) endFlip(true);
    if (m === S.view) return;
    var dir = m > S.view ? 1 : -1;
    if (reduced.matches || doc0.hidden || !currentPage()) {
      S.view = m; showAllUp = false; showPast = false;
      var pg = renderPad(); pg.classList.add('fade-in'); renderHero(false); renderSlip(); renderMore(); say((+m.slice(5)) + '월');
      return;
    }
    startFlip(m, dir);
    animateFlip(dir === 1 ? 1 : 0, 780);
  }
  function stepMonth(n) { goMonth(C.shiftYM(flip ? flip.to : S.view, n)); }
  function say(t) { var l = $('live'); l.textContent = ''; setTimeout(function () { l.textContent = t; }, 30); }

  /* 손가락(또는 마우스)으로 옆으로 끌면 종이가 따라온다 */
  function bindDrag() {
    var pad = $('pad'), st = null, dragAt = 0;
    pad.addEventListener('pointerdown', function (e) {
      if (e.button || !e.target.closest || !e.target.closest('.grid') || reduced.matches) return;
      st = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false, t: e.timeStamp, lx: e.clientX, lt: e.timeStamp, v: 0 };
    });
    pad.addEventListener('pointermove', function (e) {
      if (!st || e.pointerId !== st.id) return;
      var dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!st.on) {
        if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.3) { if (Math.abs(dy) > 14) st = null; return; }
        st.on = true; st.dir = dx < 0 ? 1 : -1; st.w = pad.offsetWidth; st.x = e.clientX;
        if (flip) endFlip(true);
        startFlip(C.shiftYM(S.view, st.dir), st.dir);
        try { pad.setPointerCapture(e.pointerId); } catch (err) {}
        dx = 0;
      }
      var raw = Math.max(0, Math.min(1, (st.dir === 1 ? -dx : dx) / (st.w * 0.9)));
      st.v = (e.clientX - st.lx) / Math.max(1, e.timeStamp - st.lt); st.lx = e.clientX; st.lt = e.timeStamp; st.raw = raw;
      if (flip) { flip.p = st.dir === 1 ? raw * 0.92 : 1 - raw * 0.92; flip.f.set(flip.p); }
      e.preventDefault();
    });
    function up(e) {
      if (!st || e.pointerId !== st.id) return;
      var s = st; st = null;
      if (!s.on || !flip) return;
      dragAt = Date.now();
      var fast = (s.dir === 1 ? -s.v : s.v) > 0.45, go = e.type !== 'pointercancel' && ((s.raw || 0) > 0.3 || fast);
      var target = go ? (s.dir === 1 ? 1 : 0) : (s.dir === 1 ? 0 : 1), dist = Math.abs(target - flip.p);
      animateFlip(target, Math.max(160, 620 * dist), 'linear');
    }
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    // 날짜 누르기와 화살표로 옮기기
    pad.addEventListener('click', function (e) { if (Date.now() - dragAt < 400) return; var d = e.target.closest ? e.target.closest('.day') : null; if (d && pad.contains(d) && !d.closest('.flip')) openDay(d.getAttribute('data-date')); });
    pad.addEventListener('keydown', function (e) {
      var d = e.target.getAttribute && e.target.getAttribute('data-date'); if (!d) return;
      var step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], to = null;
      if (step) to = C.addDays(d, step);
      else if (e.key === 'PageDown') to = C.shiftYM(C.ym(d), 1) + '-01';
      else if (e.key === 'PageUp') to = C.shiftYM(C.ym(d), -1) + '-01';
      else if (e.key === 'Home') to = C.addDays(d, -((C.dow(d) - (S.prefs.weekStart === 0 ? 0 : 1) + 7) % 7));
      else if (e.key === 'End') to = C.addDays(d, 6 - ((C.dow(d) - (S.prefs.weekStart === 0 ? 0 : 1) + 7) % 7));
      if (!to) return;
      e.preventDefault();
      if (C.ym(to) !== S.view) { if (flip) endFlip(true); S.view = C.ym(to); renderPad(); renderHero(false); renderSlip(); renderMore(); }
      var page = currentPage(), el = page.querySelector('.day:not(.out)[data-date="' + to + '"]') || page.querySelector('[data-date="' + to + '"]');
      if (el) { page.querySelectorAll('.day[tabindex="0"]').forEach(function (x) { x.setAttribute('tabindex', '-1'); }); el.setAttribute('tabindex', '0'); el.focus(); }
    });
  }

  // ───────────────────────── 올라오는 창, 알림, 복사
  var sheets = [], lockY = 0;
  /* 이미 열린 창(from) 안에서 내용만 바꾼다. '돌아가기'를 누르면 앞 내용이 그대로 나온다 */
  function subSheet(title, up, opts) {
    var body = h('div', { class: 'sheet-b' }), foot = h('div', { class: 'sheet-f', hidden: true }), ttl = h('h2', { text: title }), footWas = up.foot.hidden;
    var back = h('button', { class: 'back', type: 'button', onclick: function () { api.close(); } }, icon('left'), '돌아가기'), head = h('div', { class: 'sheet-back' }, back, ttl);
    var api = { el: up.el, body: body, foot: foot, title: ttl, head: head, closed: false, setFoot: function () { clear(foot); foot.hidden = false; for (var i = 0; i < arguments.length; i++) add(foot, arguments[i]); }, close: function (silent) {
      if (api.closed) return; if (api.sub) api.sub.close(silent);
      api.closed = true; up.sub = null; [head, body, foot].forEach(function (x) { x.parentNode.removeChild(x); });
      up.head.hidden = false; up.body.hidden = false; up.foot.hidden = footWas; var f = up.back; if (f && doc0.contains(f)) f.focus({ preventScroll: true });
      if (opts.onClose && !silent) opts.onClose();
    } };
    up.back = doc0.activeElement; up.sub = api; up.head.hidden = up.body.hidden = up.foot.hidden = true;
    up.head.parentNode.insertBefore(head, up.head); add(up.el, [body, foot]);
    setTimeout(function () { var t = !api.closed && (body.querySelector(opts.focus || 'x') || back); if (t) t.focus({ preventScroll: true }); }, 60);
    return api;
  }
  function openSheet(title, opts) {
    opts = opts || {};
    if (opts.from && opts.from.body && !opts.from.closed) return subSheet(title, opts.from, opts);
    var prev = doc0.activeElement;
    var veil = h('div', { class: 'veil' }), body = h('div', { class: 'sheet-b' }), foot = h('div', { class: 'sheet-f', hidden: true });
    var ttl = h('h2', { text: title, id: 'sh-t' + sheets.length });
    var sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': ttl.id },
      h('div', { class: 'sheet-h' }, ttl, h('button', { class: 'icon-btn', type: 'button', 'aria-label': '닫기', onclick: function () { api.close(); } }, icon('x'))), body, foot);
    var api = { el: sheet, body: body, foot: foot, title: ttl, head: ttl, closed: false, close: function (silent) {
      if (api.closed) return; if (api.sub) api.sub.close(silent); api.closed = true;
      sheets.splice(sheets.indexOf(api), 1);
      veil.classList.remove('on'); sheet.classList.remove('on');
      setTimeout(function () { if (veil.parentNode) veil.parentNode.removeChild(veil); if (sheet.parentNode) sheet.parentNode.removeChild(sheet); }, 300);
      if (!sheets.length) { doc0.body.classList.remove('lock'); doc0.body.style.top = ''; window.scrollTo(0, lockY); $('app').removeAttribute('aria-hidden'); dropBack(); }
      if (prev && prev.focus && doc0.contains(prev)) try { prev.focus({ preventScroll: true }); } catch (e) {}
      if (opts.onClose && !silent) opts.onClose();
    }, setFoot: function () { clear(foot); foot.hidden = false; for (var i = 0; i < arguments.length; i++) add(foot, arguments[i]); } };
    veil.addEventListener('click', function () { api.close(); });
    sheet.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); var top = api; while (top.sub) top = top.sub; top.close(); return; }
      if (e.key !== 'Tab') return;
      var f = sheet.querySelectorAll('button:not([disabled]),input:not([disabled]),select,textarea,a[href],[tabindex="0"]'), list = [];
      f.forEach(function (x) { if (x.offsetParent !== null) list.push(x); });
      if (!list.length) return;
      if (e.shiftKey && doc0.activeElement === list[0]) { e.preventDefault(); list[list.length - 1].focus(); }
      else if (!e.shiftKey && doc0.activeElement === list[list.length - 1]) { e.preventDefault(); list[0].focus(); }
    });
    if (toastEl && toastEl.parentNode) toastEl.parentNode.removeChild(toastEl); // 알림이 새로 연 창의 단추를 덮지 않게 치운다
    if (!sheets.length) { lockY = window.scrollY || 0; doc0.body.style.top = (-lockY) + 'px'; doc0.body.classList.add('lock'); $('app').setAttribute('aria-hidden', 'true'); }
    sheets.push(api); holdBack();
    doc0.body.appendChild(veil); doc0.body.appendChild(sheet);
    void sheet.offsetWidth; veil.classList.add('on'); sheet.classList.add('on');
    setTimeout(function () { if (api.closed) return; var t = sheet.querySelector(opts.focus || '.sheet-h .icon-btn'); if (t) try { t.focus({ preventScroll: true }); } catch (e) {} }, opts.focus ? 60 : 0);
    return api;
  }
  /* 휴대폰의 뒤로 가기는 달력을 떠나지 않고 맨 위 창만 닫는다 */
  function atSheet() { return !!(history.state && history.state.sheet); }
  function holdBack() { try { if (!atSheet()) history.pushState({ sheet: 1 }, ''); } catch (e) {} }
  function dropBack() { setTimeout(function () { try { if (!sheets.length && atSheet()) history.back(); } catch (e) {} }, 0); }
  window.addEventListener('popstate', function () {
    if (!sheets.length || atSheet()) return;
    var top = sheets[sheets.length - 1]; while (top.sub) top = top.sub; top.close(); if (sheets.length) holdBack();
  });
  function closeAll() { sheets.slice().forEach(function (s) { s.close(true); }); }
  var toastEl = null, toastT = 0;
  function toast(msg, undo) {
    if (toastEl && toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
    clearTimeout(toastT);
    var el = toastEl = h('div', { class: 'toast' + (undo ? '' : ' solo'), role: 'status' }, h('span', { text: msg }));
    if (undo) el.appendChild(h('button', { type: 'button', text: '되돌리기', onclick: function () { if (el.parentNode) el.parentNode.removeChild(el); undo(); } }));
    doc0.body.appendChild(el); void el.offsetWidth; el.classList.add('on');
    toastT = setTimeout(function () { el.classList.remove('on'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 250); }, undo ? 5000 : 2600);
  }
  function showText(title, text, why) { // 복사가 막힌 곳에서는 글을 보여 주고 직접 고르게 한다
    var sh = openSheet(title), ta = h('textarea', { class: 'ta', readonly: true, value: text, style: 'min-height:180px', 'aria-label': title });
    add(sh.body, [h('p', { class: 'hint', style: 'margin:0 2px 10px', text: why || '여기서는 바로 복사할 수 없어요. 아래 글을 길게 눌러 모두 고른 뒤 복사해 주세요.' }), ta]);
    setTimeout(function () { ta.focus(); ta.select(); }, 80);
  }
  function copySync(text) { // 누른 그 순간에 복사를 끝낸다. 바로 새 창을 여는 단추에 쓴다
    var ta = h('textarea', { value: text, style: 'position:fixed;left:-999px;top:0;opacity:0', readonly: true }), ok = false;
    doc0.body.appendChild(ta); ta.select(); try { ta.setSelectionRange(0, text.length); ok = doc0.execCommand('copy'); } catch (e) {}
    doc0.body.removeChild(ta); return ok;
  }
  function tryCopy(text, yes, no) {
    function fallback() { if (copySync(text)) yes(); else no(); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(yes, fallback);
    else fallback();
  }
  function copy(text, okMsg, title) { tryCopy(text, function () { toast(okMsg || '복사했어요'); }, function () { showText(title || '복사할 글', text); }); }
  function claudeLink(cls, word, textOf, after, fail) { // 복사와 Claude 열기를 한 번에
    return h('a', { class: cls, href: AIS.claude.url, target: '_blank', rel: 'noopener noreferrer', text: word, onclick: function (e) {
      if (!copySync(textOf())) { e.preventDefault(); fail(); return; }
      setTimeout(after, 0);
    } });
  }
  function saveFile(name, text, mime, shareFirst) {
    var done = function () { toast('파일을 저장했어요'); };
    try {
      var file = typeof File !== 'undefined' ? new File([text], name, { type: mime }) : null;
      if (shareFirst && file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: name }).then(function () {}, function (e) { if (!e || e.name !== 'AbortError') dl(); }); return; }
    } catch (e) {}
    dl();
    function dl() {
      try {
        var url = URL.createObjectURL(new Blob([text], { type: mime })), a = h('a', { href: url, download: name, style: 'display:none' });
        doc0.body.appendChild(a); a.click(); setTimeout(function () { doc0.body.removeChild(a); URL.revokeObjectURL(url); }, 1500); done();
      } catch (e) { showText(name, text, '여기서는 파일로 저장할 수 없어요. 아래 글을 복사해서 메모장에 붙여 두세요.'); }
    }
  }
  var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  var canLink = /^https?:$/.test(location.protocol);

  // ───────────────────────── 넣기·고치기
  function num(v) { // '17,000' '3만 5천' '9.99' → 숫자
    v = String(v === null || v === undefined ? '' : v).trim(); if (!v) return null;
    var w = C.parseWon(/[만천원]/.test(v) ? v : v.replace(/,/g, '') + '원');
    if (w !== null && /[만천]/.test(v)) return w;
    var n = parseFloat(v.replace(/[,\s원$]/g, '')); return isFinite(n) && n >= 0 ? n : null;
  }
  function fitTa(ta) { // 글 칸은 글만큼 늘리고, 다 못 보여 주면 줄이 반쯤 잘리지 않는 높이에서 멈춘다
    if (!ta || ta.hidden || !ta.offsetParent) return;
    var many = !!ta.closest('.many'), ln = 24, top = 15.5, max = many ? 3 : Math.max(4, Math.floor((window.innerHeight * .34 - top) / ln)); 
    ta.style.height = 'auto'; ta.style.maxHeight = 'none';
    var rows = Math.round((ta.scrollHeight - 28) / ln);
    ta.style.height = (rows > max ? max * ln + top + 1.5 : Math.max(many ? 0 : 108, rows * ln + 31)) + 'px';
    ta.classList.toggle('more', rows > max);
  }
  function field(label, input, d, key) {
    var f = h('label', { class: 'f' }, h('span', { text: label }), input);
    if (key) f.dataset.k = key;
    if (d && key) decorate(f, d, key);
    return f;
  }
  function dayOf(d) { return (d.ask || []).filter(function (a) { return a.f === 'date'; }).map(function (a) { return (a.opts || [])[0]; })[0]; }
  function decorate(f, d, key, refresh) { // 물어볼 것과 '이렇게 읽었어요'를 칸 아래에 붙인다
    (d.ask || []).forEach(function (a) {
      if (a.f !== key || a.done) return;
      f.classList.add('ask'); f.appendChild(h('div', { class: 'q', text: a.q }));
      if (a.opts && a.opts.length) {
        var box = h('div', { class: 'opts' });
        a.opts.forEach(function (o) {
          var lab = key === 'repeat' && a.meet ? (o === 'none' ? '한 번만' : (d.date || dayOf(d)) ? C.repeatText({ kind: 'meet', date: d.date || dayOf(d), repeat: o }) : { weekly: '매주', biweekly: '격주' }[o] || '매달') : key === 'until' ? C.korD(o) + '까지' : key === 'time' ? C.korT(o) : key === 'date' || key === 'trialEnds' ? C.korD(o) + (a.opts.length > 1 ? '' : ' 맞아요') : key === 'title' && o === '모임' ? '그냥 ‘모임’으로 넣기' : o === 'monthly' ? '네, 매달' : key === 'amount' ? C.money(o, d.currency) : o === 'yearly' ? '1년에 한 번' : o;
          var why = key === 'date' && a.opts.length > 1 && d.quote && d.quote(d, key, o); // 어느 말에서 나온 날인지
          box.appendChild(h('button', { class: 'opt', type: 'button', onclick: function (e) { e.preventDefault(); d[key] = o; if (a.also) Object.assign(d, a.also); a.done = true; d.redraw(); } }, h('span', { text: lab }), why && text0(why) !== text0(lab) ? h('small', { text: why }) : null));
        });
        if (key === 'until') box.appendChild(h('button', { class: 'opt line', type: 'button', text: '계속해요', onclick: function (e) { e.preventDefault(); a.done = true; d.redraw(); } }));
        if (key === 'repeat' && !a.meet) box.appendChild(h('button', { class: 'opt', type: 'button', text: '한 번만 낸 돈이에요', onclick: function (e) { e.preventDefault(); d.once = true; a.done = true; d.redraw(); } }));
        f.appendChild(box);
      }
    });
    (Array.isArray(d.notes) ? d.notes : []).forEach(function (n) {
      if (n.f !== key || n.done || n.info && d.kind === 'meet') return;
      var el = h('div', { class: 'note' }, h('span', { text: n.t }));
      if (n.alt) el.appendChild(h('button', { type: 'button', text: C.ro(key === 'time' ? C.korT(n.alt) : key === 'amount' ? C.money(n.alt, d.currency) : C.korD(n.alt)) + ' 바꾸기', onclick: function (e) { e.preventDefault(); d[key] = n.alt; n.done = true; d.redraw(); } }));
      f.appendChild(el);
    });
  }
  function repeatOptions(date) {
    if (!C.validDate(date)) return [['none', '한 번만']];
    var it = { kind: 'meet', date: date }, o = [['none', '한 번만']];
    ['weekly', 'biweekly', 'monthlyDate', 'monthlyNth'].forEach(function (r) { it.repeat = r; o.push([r, C.repeatText(it)]); });
    var p = C.parts(date); if (p[2] + 7 > C.dim(p[0], p[1])) { it.repeat = 'monthlyLast'; o.push(['monthlyLast', C.repeatText(it)]); }
    return o;
  }
  function namesInput(d, key, placeholder) {
    var box = h('div', { class: 'names' }), inp = h('input', { type: 'text', placeholder: placeholder, 'aria-label': '이름 넣기', autocomplete: 'off', enterkeyhint: 'done' });
    function draw() {
      clear(box);
      (d[key] || []).forEach(function (n, i) { box.appendChild(h('span', { class: 'name' }, n, h('button', { type: 'button', 'aria-label': n + ' 빼기', onclick: function (e) { e.preventDefault(); d[key].splice(i, 1); draw(); } }, icon('x', 2.6)))); });
      box.appendChild(inp);
    }
    function take() { var v = C.cleanNames(inp.value.split(/[,、]/)); if (v.length) { d[key] = C.cleanNames((d[key] || []).concat(v)); inp.value = ''; draw(); return true; } return false; }
    inp.addEventListener('keydown', function (e) { if (e.isComposing) return; if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); if (take()) inp.focus(); } else if (e.key === 'Backspace' && !inp.value && (d[key] || []).length) { d[key].pop(); draw(); inp.focus(); } });
    inp.addEventListener('blur', take);
    box.addEventListener('click', function (e) { if (e.target === box) inp.focus(); });
    draw();
    return box;
  }
  /* 한 가지를 적는 칸들. d를 바로 고친다. */
  function passFields(d, onChange) { // 한 번에 내고 기간 동안 다니는 돈. 셋을 다 적어야 저장된다
    var p = d.pass || {}, v = { amount: p.amount || null, from: p.from || d.date || null, until: p.until || d.until || null };
    var box = h('div', { class: 'f pass-f' }, h('span', { class: 'f-l', text: '멤버십 (한 시즌, 석 달처럼 한 번에 낸 돈)' })), say = h('div', { class: 'echo' });
    function up() {
      d.dirty = true; var ok = v.amount > 0 && v.from && v.until && v.until >= v.from;
      d.passBad = !ok && v.amount > 0; if (ok) d.pass = { amount: v.amount, from: v.from, until: v.until }; else delete d.pass;
      say.textContent = ok || !v.amount ? '' : v.from && v.until ? '끝나는 날이 시작하는 날보다 빨라요.' : '언제부터 언제까지인지 골라 주세요.'; onChange();
    }
    function inp(k, label, el, conv) { el.addEventListener('input', function () { v[k] = conv(el.value); up(); }); return field(label, el, null, 'pass-' + k); }
    var dt = function (x) { return C.validDate(x) ? x : null; };
    box.appendChild(inp('amount', '낸 돈', h('input', { class: 'in num', type: 'text', inputmode: 'numeric', value: v.amount ? String(v.amount) : '', placeholder: '예) 240000' }), num));
    box.appendChild(h('div', { class: 'two' }, inp('from', '시작', h('input', { class: 'in', type: 'date', value: v.from || '' }), dt), inp('until', '끝', h('input', { class: 'in', type: 'date', value: v.until || '' }), dt)));
    box.appendChild(say); return box;
  }
  function buildForm(d, isNew, onChange) {
    var box = h('div');
    d.redraw = function () { var n = buildForm(d, isNew, onChange); box.parentNode.replaceChild(n, box); onChange(); };
    function bind(input, key, conv) { input.addEventListener('input', function () { d[key] = conv ? conv(input.value) : input.value; d.dirty = true; if (d.check) d.check = d.check.filter(function (f) { return f !== key; }); (d.ask || []).forEach(function (a) { if (a.f === key) a.done = true; }); onChange(); }); return input; }
    function echoDate(input, f, make) { var e = h('div', { class: 'echo' }); function up() { e.textContent = C.validDate(input.value) ? make(input.value) : ''; } input.addEventListener('input', up); input.addEventListener('change', up); up(); f.appendChild(e); }
    if (isNew) box.appendChild(h('div', { class: 'read-h' }, h('span', { text: d.fromText && openAsks(d).length ? '이것만 확인해 주세요.' : d.fromText ? '이렇게 읽었어요. 틀린 곳만 고쳐 주세요.' : '무엇을 넣을까요?' }),
      h('span', { class: 'seg', role: 'group', 'aria-label': '종류' },
        h('button', { type: 'button', 'aria-pressed': String(d.kind === 'meet'), text: '모임', onclick: function () { if (d.kind !== 'meet') { d.kind = 'meet'; d.repeat = 'none'; d.redraw(); } } }),
        h('button', { type: 'button', 'aria-pressed': String(d.kind === 'sub'), text: '구독', onclick: function () { if (d.kind !== 'sub') { d.kind = 'sub'; d.repeat = 'monthly'; if (d.amount === undefined || d.amount === null) d.amount = d.fee || null; d.redraw(); } } }))));
    box.appendChild(field('이름', bind(h('input', { class: 'in', type: 'text', value: d.title || '', maxlength: 60, autocomplete: 'off', placeholder: d.kind === 'sub' ? '예) 음악앱' : '예) 독서모임' }), 'title'), d, 'title'));
    var now = nowDate();
    if (d.kind === 'meet') {
      var di = bind(h('input', { class: 'in', type: 'date', value: d.date || '', min: '2000-01-01', max: '2099-12-31' }), 'date', function (v) { return C.validDate(v) ? v : null; });
      var df = field('날짜', di, d, 'date'); echoDate(di, df, function (v) { return C.korD(v) + '\u00a0· ' + nb(C.dayWord(now, v)); });
      di.addEventListener('change', function () { if (d.repeat !== 'none') d.redraw(); else { var sel = box.querySelector('[data-rep]'); if (sel) fillRep(sel); } });
      var ti = bind(h('input', { class: 'in', type: 'time', value: d.time || '', step: 300 }), 'time', function (v) { return C.validTime(v) ? v : null; });
      box.appendChild(h('div', { class: 'two' }, df, field('시간 (비워도 돼요)', ti, d, 'time')));
      (Array.isArray(d.notes) ? d.notes : []).forEach(function (n) { if (n.info) box.appendChild(h('div', { class: 'note wide', text: n.t })); });
      box.appendChild(field('장소 (비워도 돼요)', bind(h('input', { class: 'in', type: 'text', value: d.place || '', maxlength: 80, autocomplete: 'off' }), 'place'), d, 'place'));
      var nf = h('div', { class: 'f' }, h('span', { class: 'f-l', text: '함께하는 사람 (비워도 돼요)' }), namesInput(d, 'with', '예) 지수, 민호')); nf.dataset.k = 'with';
      box.appendChild(nf);
      var rs = h('select', { class: 'sel', 'data-rep': '1' });
      var fillRep = function (sel) { clear(sel); var opts = repeatOptions(d.date); if (!opts.some(function (o) { return o[0] === d.repeat; })) d.repeat = 'none'; opts.forEach(function (o) { sel.appendChild(h('option', { value: o[0], text: o[1] })); }); sel.value = d.repeat || 'none'; };
      fillRep(rs); rs.addEventListener('change', function () { d.repeat = rs.value; d.dirty = true; onChange(); });
      box.appendChild(field('반복', rs, d, 'repeat'));
      var more = h('div', { hidden: !d.open });
      var types = h('div', { class: 'types', role: 'group', 'aria-label': '종류' });
      Object.keys(TYPE_NAME).forEach(function (t) { types.appendChild(h('button', { type: 'button', 'aria-pressed': String((d.type || 'etc') === t), onclick: function () { d.type = t; types.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); this.setAttribute('aria-pressed', 'true'); } }, badge({ kind: 'meet', type: t }, 'meet'), TYPE_NAME[t])); });
      add(more, [h('div', { class: 'f' }, h('span', { class: 'f-l', text: '종류' }), types),
        h('div', { class: 'two' }, field('끝나는 시간', bind(h('input', { class: 'in', type: 'time', value: d.end || '', step: 300 }), 'end', function (v) { return C.validTime(v) ? v : null; }), null, 'end'),
          field('회비', bind(h('input', { class: 'in num', type: 'text', inputmode: 'numeric', value: d.fee ? String(d.fee) : '', placeholder: '예) 15000' }), 'fee', num), d, 'fee')),
        h('div', { class: 'f' }, h('span', { class: 'f-l', text: '회비 내는 때' }), h('span', { class: 'seg', role: 'group', 'aria-label': '회비 내는 때' }, [['', '갈 때마다'], ['month', '한 달에 한 번']].map(function (z) { return h('button', { type: 'button', 'aria-pressed': String((d.feeBy || '') === z[0]), text: z[1], onclick: function (e) { d.feeBy = z[0] || undefined; d.dirty = true; this.parentNode.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === e.currentTarget)); }); onChange(); } }); }))),
        passFields(d, onChange),
        field('준비할 것', bind(h('input', { class: 'in', type: 'text', value: d.prep || '', maxlength: 120, placeholder: '예) 책 끝까지 읽기' }), 'prep'), null, 'prep'),
        h('div', { class: 'two' }, field('준비 마감', bind(h('input', { class: 'in', type: 'date', value: d.prepDue || '' }), 'prepDue', function (v) { return C.validDate(v) ? v : null; }), null, 'prepDue'),
          field('언제까지 반복', bind(h('input', { class: 'in', type: 'date', value: d.until || '' }), 'until', function (v) { return C.validDate(v) ? v : null; }), d, 'until')),
        field('메모', bind(h('input', { class: 'in', type: 'text', value: d.memo || '', maxlength: 300 }), 'memo')),
        h('label', { class: 'check' }, (function () { var c = h('input', { type: 'checkbox', checked: !!d.host }); c.addEventListener('change', function () { d.host = c.checked; }); return c; })(), h('span', { text: '내가 여는 모임이에요 (누가 왔는지 남길 수 있어요)' }))]);
      var mb = h('button', { class: 'morebtn', type: 'button', 'aria-expanded': String(!!d.open), hidden: !!d.open, onclick: function () { d.open = true; more.hidden = false; mb.hidden = true; } }, '회비, 멤버십, 준비할 것 더 적기', icon('down'));
      add(box, [mb, more]);
    } else {
      var ai = bind(h('input', { class: 'in num', type: 'text', inputmode: 'decimal', value: d.amount === null || d.amount === undefined ? '' : String(d.amount), placeholder: d.currency === 'USD' ? '예) 20' : '예) 17000' }), 'amount', num);
      var cur = h('span', { class: 'seg', role: 'group', 'aria-label': '돈 단위' },
        h('button', { type: 'button', 'aria-pressed': String(d.currency !== 'USD'), text: '원', onclick: function () { d.currency = 'KRW'; d.redraw(); } }),
        h('button', { type: 'button', 'aria-pressed': String(d.currency === 'USD'), text: '달러', onclick: function () { d.currency = 'USD'; d.redraw(); } }));
      box.appendChild(field('금액', h('div', { class: 'amt' }, ai, cur), d, 'amount'));
      var sd = bind(h('input', { class: 'in', type: 'date', value: d.date || '', min: '2000-01-01', max: '2099-12-31' }), 'date', function (v) { return C.validDate(v) ? v : null; });
      var sf = field('결제일 (다음에 나가는 날이나 처음 낸 날)', sd, d, 'date');
      echoDate(sd, sf, function (v) { return d.repeat === 'yearly' || d.repeat === 'monthly' ? C.repeatText({ kind: 'sub', date: v, repeat: d.repeat }) + '에 나가요' : C.korD(v); });
      box.appendChild(sf);
      var ss = h('select', { class: 'sel' }, d.repeat === 'monthly' || d.repeat === 'yearly' ? null : h('option', { value: '', text: '골라 주세요' }), h('option', { value: 'monthly', text: '매달' }), h('option', { value: 'yearly', text: '1년에 한 번' }));
      ss.value = d.repeat === 'yearly' || d.repeat === 'monthly' ? d.repeat : '';
      ss.addEventListener('change', function () { d.repeat = ss.value || undefined; (d.ask || []).forEach(function (a) { if (a.f === 'repeat') a.done = true; }); d.redraw(); });
      var rf = field('결제 주기', ss, d, 'repeat');
      if (d.once) rf.appendChild(h('div', { class: 'q', text: '한 번만 낸 돈은 달력에 넣지 않아도 돼요. 넣으려면 결제 주기를 골라 주세요.' }));
      box.appendChild(rf);
      var te = field('무료 체험이 끝나는 날', bind(h('input', { class: 'in', type: 'date', value: d.trialEnds || '' }), 'trialEnds', function (v) { return C.validDate(v) ? v : null; }), d, 'trialEnds'), teAsk = te.classList.contains('ask');
      if (teAsk) box.appendChild(te); // 묻는 칸은 접어 두지 않는다
      var more2 = h('div', { hidden: !d.open });
      var sw = h('div', { class: 'sw', role: 'group', 'aria-label': '색' });
      PALETTE.forEach(function (c) { var b = h('button', { type: 'button', 'aria-label': '색 고르기', 'aria-pressed': String(d.color === c), onclick: function () { d.color = c; sw.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); }); b.setAttribute('aria-pressed', 'true'); } }); b.style.setProperty('--c', c); sw.appendChild(b); });
      add(more2, [teAsk ? null : te,
        field('끊는 곳 주소나 메모', bind(h('input', { class: 'in', type: 'text', value: d.memo || '', maxlength: 300, placeholder: '예) https://…', autocapitalize: 'off', autocomplete: 'off' }), 'memo')),
        h('div', { class: 'f' }, h('span', { class: 'f-l', text: '색' }), sw)]);
      var mb2 = h('button', { class: 'morebtn', type: 'button', hidden: !!d.open, onclick: function () { d.open = true; more2.hidden = false; mb2.hidden = true; } }, '무료 체험, 끊는 곳 더 적기', icon('down'));
      add(box, [mb2, more2]);
    }
    if (isNew && openAsks(d).length) { // 물어볼 것이 있는 칸을 맨 위로 올린다
      var top = box.firstChild.nextSibling, up = [];
      [].forEach.call(box.children, function (c) { if (c.classList.contains('ask') || c.classList.contains('two') && c.querySelector('.ask')) up.push(c); });
      up.forEach(function (c) { if (c !== top) box.insertBefore(c, top); else top = top.nextSibling; });
      box.classList.add('asking');
    }
    return box;
  }
  /* 이미 달력에 있는 것과 같은가. 모임은 이름과 날짜, 구독은 이름으로 본다 */
  function already(d) {
    var norm = function (s) { return String(s || '').replace(/[^가-힣A-Za-z0-9]/g, '').toLowerCase(); }, t = norm(d.title), now = nowDate();
    if (!t || d.kind === 'meet' && !C.validDate(d.date)) return null;
    var same = S.doc.items.filter(function (x) {
      if (isEx(x) || x.kind !== d.kind || norm(x.title) !== t) return false;
      if (d.kind === 'sub') return C.active(x, now);
      if (x.date === d.date || C.occ(x, d.date, d.date).length) return true;
      var y = d.repeat && d.repeat !== 'none' ? toItem(d) : null; return !!(y && C.occ(y, x.date, x.date).length);
    })[0] || null;
    if (same || d.kind !== 'meet' || !d.changed) return same;
    // 날짜가 바뀐 공지: 바뀌기 전 날짜에 이름이 같거나 한쪽이 다른 쪽에 든 모임이 있으면 그것이다
    var meets = S.doc.items.filter(function (x) { var n = norm(x.title); return !isEx(x) && x.kind === 'meet' && n.length > 1 && (n === t || n.indexOf(t) >= 0 || t.indexOf(n) >= 0); });
    var hit = meets.filter(function (x) { return oldDate(x, d); }); if (hit.length === 1) return hit[0];
    var next = meets.filter(function (x) { return norm(x.title) === t && x.repeat === 'none' && x.date >= now; }); return next.length === 1 ? next[0] : null;
  }
  /* 바뀐 공지는 달력에 있는 모임부터 찾는다. 글에 그 이름이 있고 날짜도 맞는 모임이 하나면 이름을 맞춰 준다. 이름에 든 지명은 새 장소가 아니다 */
  function knowMeet(d, text) {
    if (d.kind !== 'meet' || !d.changed || !C.validDate(d.date)) return;
    var norm = function (s) { return String(s || '').replace(/[^가-힣A-Za-z0-9]/g, '').toLowerCase(); }, tx = norm(text);
    var hit = S.doc.items.filter(function (x) { return x.kind === 'meet' && !isEx(x) && norm(x.title).length > 2 && tx.indexOf(norm(x.title)) >= 0 && (oldDate(x, d) || C.occ(x, d.date, d.date).length); });
    if (hit.length !== 1) return;
    d.title = hit[0].title; d.ask = (d.ask || []).filter(function (a) { return a.f !== 'title'; }); d.check = (d.check || []).filter(function (f) { return f !== 'title'; });
    if (d.place && norm(d.title).indexOf(norm(d.place)) >= 0) d.place = '';
  }
  function oldDate(x, d) { return d.changed && ((d.was || {}).date || []).filter(function (v) { return v !== d.date && C.occ(x, v, v).length; })[0] || null; }
  function openAsks(d) { return (d.ask || []).filter(function (a) { return !a.done && !(a.f === 'repeat' && d.kind === 'meet' && !a.meet) && !(a.f === 'until' && (!d.repeat || d.repeat === 'none')); }); }
  function nameless(d) { return d.kind === 'meet' && !String(d.title || '').trim() && (d.ask || []).some(function (a) { return a.f === 'title'; }); } // 이름을 못 찾은 모임. 안 적으면 '모임'으로 넣는다
  function problem(d) { // 넣을 수 없는 까닭. 없으면 ''
    if ((!d.title || !String(d.title).trim()) && !nameless(d)) return d.kind === 'sub' ? '무슨 구독인지 적어 주세요' : '이름을 적어 주세요';
    if (!C.validDate(d.date)) return d.kind === 'sub' ? '결제일을 넣어 주세요' : '날짜를 넣어 주세요';
    if (d.kind === 'sub' && (typeof d.amount !== 'number' || !isFinite(d.amount))) return '금액을 적어 주세요';
    if (d.kind === 'sub' && d.repeat !== 'monthly' && d.repeat !== 'yearly') return '매달 나가는지 골라 주세요';
    if (d.kind === 'meet' && d.passBad) return '멤버십 기간을 채워 주세요';
    if (d.kind === 'meet' && d.until && d.until < d.date) return '반복이 끝나는 날이 시작보다 빨라요';
    return '';
  }
  function brief(s) { return s.length > 13 ? s.slice(0, 12) + '…' : s; } // 알림 한 줄에 들어가게
  function feeT(it) { return (it.feeBy ? '한 달 ' : '') + C.won(it.fee); }
  function timeless(d) { return d.kind === 'meet' && !d.time && openAsks(d).some(function (a) { return a.f === 'time'; }); }
  /* 이미 있는 것을 새로 읽은 내용으로 바꾼다. 새 글에 없는 칸은 원래 값을 지킨다 */
  function filled(v) { return !(v === null || v === undefined || v === '' || v === false || typeof v === 'object' && !Object.keys(v).length); }
  function onceOf(was, d) { return was.kind === 'meet' && was.repeat !== 'none' && (!d.repeat || d.repeat === 'none') && d.date ? C.occ(was, d.date, d.date)[0] || (oldDate(was, d) ? C.occ(was, oldDate(was, d), oldDate(was, d))[0] : null) : null; }
  function swapIn(was, n, d) { // was를 바로 고친다
    var one = onceOf(was, d), o = C.clone(was);
    if (one) { // 되풀이하는 모임은 그날 것만 바꾼다
      var at = n.place || one.place; if (n.time && n.time !== one.time || n.date !== one.date || at !== one.place) { was.moves[one.orig] = { date: n.date, time: n.time || one.time }; if (at && at !== was.place) was.moves[one.orig].place = at; }
      var say = [n.prep && n.prep !== was.prep ? n.prep : '', n.fee && n.fee !== was.fee ? '회비 ' + feeT(n) : '', n.memo && n.memo !== was.memo ? n.memo : ''].filter(Boolean).join(', ');
      if (say) was.notes[one.orig] = [was.notes[one.orig], say].filter(Boolean).join(', ').slice(0, 200);
      return;
    }
    Object.keys(n).forEach(function (k) { if (k !== 'id' && filled(n[k]) && !(k === 'repeat' && n[k] === 'none') && !(k === 'type' && n[k] === 'etc')) was[k] = n[k]; });
    if (n.fee && !n.feeBy) delete was.feeBy;
    if (n.kind === 'sub' && !n.raise && n.amount !== o.amount) { delete was.raise; if (n.date > nowDate() && n.date > o.date && was.currency === o.currency && was.repeat === o.repeat && !n.trialEnds && !o.trialEnds) was.raise = { from: n.date, was: C.priceOn(o, nowDate()) }; } // 새 금액은 글에 적힌 날부터다
    if (n.kind === 'sub' && was.raise && n.date > o.date && C.occ(o, n.date, n.date).length) was.date = o.date;
    if (n.time && n.time !== o.time && !n.end) was.end = null; // 시작이 바뀌었으면 예전 끝 시간은 맞지 않는다
    if (o.repeat !== 'none' && C.occ(o, n.date, n.date).length) was.date = o.date;
  }
  function changesOf(was, n) { // 무엇이 바뀌는지 짧게
    var a = [], one = onceOf(was, n), w = one || was;
    if (n.kind === 'sub') {
      if (typeof n.amount === 'number' && n.amount !== was.amount) a.push(C.money(was.amount, was.currency) + ' → ' + C.money(n.amount, n.currency || was.currency));
      if (n.date && C.parts(n.date)[2] !== C.parts(was.date)[2]) a.push('결제일 ' + nb(shortDate(n.date)));
      if (n.repeat && n.repeat !== was.repeat) a.push(n.repeat === 'yearly' ? '1년에 한 번' : '매달');
      if (n.trialEnds && n.trialEnds !== was.trialEnds) a.push('무료 체험 ' + nb(shortDate(n.trialEnds)) + '까지');
    }
    else {
      if (n.date && !C.occ(was, n.date, n.date).length && (one || was.repeat === 'none')) a.push(nb(shortDate(w.date)) + ' → ' + nb(shortDate(n.date)));
      if (n.time && n.time !== w.time) a.push((w.time ? nb(C.korT(w.time)) : '시간 없음') + ' → ' + nb(C.korT(n.time)));
      if (n.end && !one && n.end !== was.end) a.push('끝나는 시간 ' + nb(C.korT(n.end)));
      if (!one && n.repeat && n.repeat !== 'none' && n.repeat !== was.repeat) a.push(C.repeatText(n));
      if (!one && (n.with || []).some(function (p) { return (was.with || []).indexOf(p) < 0; })) a.push('함께 ' + n.with.join(', '));
      if (n.place && n.place !== w.place) a.push('장소 ' + (w.place ? w.place + ' → ' : '') + n.place);
      if (n.prep && n.prep !== was.prep) a.push('준비 ' + n.prep);
      if (n.fee && n.fee !== was.fee) a.push('회비 ' + feeT(n));
    }
    return a;
  }
  function toItem(d) {
    var o = {}; Object.keys(d).forEach(function (k) { if (['ask', 'redraw', 'dirty', 'open', 'fromText', 'once', 'skip', 'on', 'dup', 'upd', 'swap', 'passBad', 'changed', 'was', 'check', 'mixed'].indexOf(k) < 0 && !(k === 'notes' && Array.isArray(d[k]))) o[k] = d[k]; });
    if (o.kind === 'meet') ['amount', 'currency', 'trialEnds', 'cancelled', 'used', 'raise'].forEach(function (k) { delete o[k]; });
    else ['type', 'time', 'end', 'place', 'until', 'prep', 'prepDue', 'fee', 'feeBy', 'with', 'host', 'skips', 'moves', 'went', 'came', 'notes', 'got', 'pass'].forEach(function (k) { delete o[k]; });
    if (nameless(d)) o.title = '모임';
    if (o.kind === 'meet' && !o.type) o.type = C.typeOf(o.title || '');
    return C.tidy(o);
  }
  function findJson(text) { // Claude의 답이나 저장해 둔 파일 내용
    var t = String(text || ''), cands = [], m, re = /```(?:json)?\s*([\s\S]*?)```/g;
    while ((m = re.exec(t))) cands.push(m[1]);
    var i = t.search(/[\[{]/);
    if (i >= 0) { var open = t.charAt(i), close = open === '{' ? '}' : ']', j = t.lastIndexOf(close); if (j > i) cands.push(t.slice(i, j + 1)); }
    for (i = 0; i < cands.length; i++) { try { var r = C.readDoc(JSON.parse(cands[i])); if (r && (r.doc.items.length || r.bad)) return r; } catch (e) {} }
    return null;
  }
  function text0(s) { return String(s || '').replace(/[^가-힣A-Za-z0-9]/g, ''); }
  function numTag(n) { return n ? h('i', { class: 'src-n', 'aria-label': n + '번', text: String(n) }) : null; } // 붙인 글의 줄과 짝을 맞추는 번호
  function spanT(d) { var a = C.korT(d.time), b = d.end ? C.korT(d.end) : ''; return nb(a) + (b ? '\u2060~\u2060' + nb(a.slice(0, 2) === b.slice(0, 2) ? b.slice(3) : b) : ''); }
  function nb(s) { return String(s).replace(/ /g, '\u00a0'); }
  function sameItem(a, b) { var s = function (x) { return JSON.stringify(x, function (k, v) { return v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce(function (o, q) { o[q] = v[q]; return o; }, {}) : v; }); }; return s(C.tidy(a)) === s(C.tidy(b)); }
  function pickRow(it, isNew, checked, onToggle, onEdit, warn, dup, no) {
    var cb = h('input', { type: 'checkbox', checked: checked, 'aria-label': it.title + ' 넣기' });
    cb.addEventListener('change', function () { onToggle(cb.checked); });
    var s = it.kind === 'sub' ? [it.date ? shortDate(it.date) : null, typeof it.amount === 'number' ? C.money(C.priceOn(it, it.date || ''), it.currency) : null, it.raise && it.date < it.raise.from ? shortDate(it.raise.from) + '부터 ' + C.money(it.amount, it.currency) : null, it.repeat === 'yearly' ? '1년에 한 번' : it.repeat === 'monthly' ? '매달' : null]
      : [it.date ? shortDate(it.date) : null, it.time ? spanT(it) : null, it.repeat && it.repeat !== 'none' && it.date ? C.repeatText(it) : null, it.place || null];
    return h('div', { class: 'pick' }, cb, badge(it.kind === 'sub' ? it : Object.assign({ type: 'etc' }, it), it.kind === 'sub' ? 'pay' : 'meet', it.with),
      h('div', { class: 'row-main' }, h('div', { class: 'row-t' }, numTag(no), it.title || '(이름 없음)'), h('div', { class: 'row-s' + (warn ? ' warn' : ''), text: warn || '' }, warn ? null : dots(s))),
      isNew === false ? h('span', { class: 'chip', text: sameItem(it, byId(it.id)) ? '그대로' : '바뀜' }) : dup ? h('span', { class: 'chip', text: '이미 있음' }) : null,
      onEdit ? h('button', { class: 'edit', type: 'button', text: '고치기', onclick: onEdit }) : null);
  }
  function blanks(d) { // 비어 있는 칸. must: 채워야 넣을 수 있는 것, may: 비워 둬도 되는 것
    var must = [], may = [], sub = d.kind === 'sub';
    if (!d.title || !String(d.title).trim()) must.push('이름');
    if (sub && openAsks(d).some(function (a) { return a.f === 'trialEnds'; })) must.push('체험 끝나는 날');
    if (sub && typeof d.amount !== 'number') must.push('금액');
    if (!C.validDate(d.date)) must.push(sub ? '결제일' : '날짜');
    if (sub && d.repeat !== 'monthly' && d.repeat !== 'yearly') must.push('결제 주기');
    if (!sub && !d.time) ((d.ask || []).some(function (a) { return a.f === 'time' && !a.done; }) ? must : may).push('시간');
    var had = !sub && !d.place && d.changed ? already(d) : null; // 바뀐 공지에 장소가 없으면 달력에 있던 장소를 그대로 쓴다
    if (!sub && !d.place && !(had && had.place)) may.push('장소');
    return { must: must, may: may }; // 이름과 시간, 체험 끝나는 날은 비워도 넣을 수 있지만 눈에 띄게 알린다
  }
  function emptyWord(a) { var w = a[a.length - 1]; return a.join(', ') + (/지$/.test(w) ? ' 알려 주세요' : (C.hasBatchim(w.charAt(w.length - 1)) ? '이' : '가') + ' 비었어요'); }
  /* 문장에서 짐작한 칸. 값은 채워 두고 한 상자에 모아 한 번에 확인받는다. 확인하지 않아도 넣을 수 있다 */
  var CHECK = { title: '이름', place: '장소', with: '함께하는 사람', date: '날짜', time: '시간', fee: '회비' };
  var ODD_NAME = /여러분|멤버$|안녕|친구들아|얘들아|지냈|클럽장|([가-힣A-Za-z]{3,}).+\1/; // 인사말이거나 같은 말이 두 번 든 이름
  function weakOf(d) { return d.on === false ? [] : (d.check || []).concat(d.fromText && d.kind === 'meet' && (d.check || []).indexOf('title') < 0 && ODD_NAME.test(d.title || '') ? ['title'] : []).filter(function (f) { return CHECK[f] && filled(d[f]); }); }
  function weakNames(d) { return weakOf(d).map(function (f) { return CHECK[f]; }); }
  /* 붙인 글에서 이 건의 칸마다 보고 정한 말: {date: '1월 9일(토)', …}. 글이 없으면 null */
  function quotesOf(text, items, d) { // d가 물음의 보기를 넣어 본 사본이면 그 보기의 근거가 나온다
    if (!text) return null;
    var n = items.indexOf(d), q = {}, ms = C.evidence(text, items, nowDate()).marks.filter(function (m) { return m.is.indexOf(n) >= 0; });
    ms.forEach(function (m) { [m.f, m.also].forEach(function (f) {
      if (!f) return; var o = q[f], t = text.slice(m.a, m.b).trim();
      if (!o) q[f] = { a: m.a, b: m.b, t: t }; else if (m.a - o.b < 12 && text.slice(o.b, m.a).indexOf('\n') < 0) { o.b = m.b; o.t = text.slice(o.a, m.b).trim(); } else o.t += ' … ' + t;
    }); });
    if (q.time && q.end && q.end.a > q.time.a && q.end.a - q.time.b < 14) q.time.t = text.slice(q.time.a, q.end.b).trim();
    return q;
  }
  function readCard(d, onChange, onOpen, no, one, quote) { // 읽은 한 건을 저장될 값 그대로 보여 주는 카드. one: 한 건만 읽었을 때
    var main = h('button', { class: 'mc-main', type: 'button', onclick: function () { api.open(!opened, 'title'); } });
    var edit = h('button', { class: 'mc-btn', type: 'button', onclick: function () { if (!d.on) { d.on = d.swap = true; paint(); onChange(); return; } api.open(!opened); } });
    var drop = one ? null : h('button', { class: 'mc-btn', type: 'button', onclick: function () { d.on = !d.on; d.swap = false; if (!d.on) api.open(false); paint(); onChange(); } });
    var asks = h('div', { class: 'mc-asks' }), table = h('div', { class: 'evs' }), body = h('div', { class: 'mc-body', hidden: true }), card = h('div', { class: 'mcard' + (one ? ' one' : ''), role: 'group' }, h('div', { class: 'mc-top' }, main, h('div', { class: 'mc-side' }, edit, drop)), asks, table, body), opened = false;
    function again() { paint(); onChange(); }
    function yd(v) { return (v.slice(0, 4) === nowDate().slice(0, 4) ? '' : v.slice(0, 4) + '년 ') + nb(C.korD(v)); }
    function md(v) { return nb(C.korD(v).replace(/ [^ ]+$/, '')); }
    function tables() { // 저장될 값을 한 줄에 하나씩, 그 옆에 글에서 보고 정한 말을 적는다
      var q = quote && quote(d), has = C.validDate(d.date), weak = weakOf(d), any = 0, same = function (v) { return String(v).replace(/[^가-힣A-Za-z0-9$]/g, '').toLowerCase(); };
      clear(table);
      function put(k, label, v, qs, calc) { // qs: 근거를 찾아볼 칸. calc: 글에 없을 때 어떻게 정했는지
        if (!v) return;
        var g = q && [].concat(qs || k).map(function (f) { return q[f]; }).filter(Boolean)[0], src = null;
        if (q && k) {
          any++;
          if (g && same(g.t) === same(v)) src = h('span', { class: 'ev-q ok' }, icon('check', 2.6), '글 그대로');
          else if (g) src = h('span', { class: 'ev-q' }, h('mark', { class: 'hl-' + k, text: g.t }));
          else src = h('span', { class: 'ev-q no', text: d.dirty ? '직접 적음' : calc || '글에서 못 찾음' });
        }
        table.appendChild(h('button', { class: 'ev' + (weak.indexOf(k) >= 0 ? ' weak' : '') + (src ? '' : ' solo'), type: 'button', disabled: !d.on, onclick: function () { api.open(true, k); } }, h('span', { class: 'ev-k', text: label }), h('span', { class: 'ev-v', text: v }), src));
      }
      var rep = has && d.repeat && d.repeat !== 'none';
      if (d.kind === 'sub') {
        var up = has && d.raise && d.date < d.raise.from && typeof d.amount === 'number'; // 다음 결제는 아직 옛 금액이다
        put('amount', '금액', up ? C.money(d.raise.was, d.currency) + ', ' + md((C.occ(toItem(Object.assign({}, d, { cancelled: null })), d.raise.from, C.addDays(d.raise.from, 400))[0] || { date: d.raise.from }).date) + '부터 ' + C.money(d.amount, d.currency) : typeof d.amount === 'number' ? C.money(d.amount, d.currency) + (d.raise ? ', 그 전 결제는 ' + C.money(d.raise.was, d.currency) : '') : '');
        var same1 = q && q.date && q.repeat && q.date.t === q.repeat.t && d.repeat === 'monthly'; // '매월 3일' 한 마디가 둘 다 말한다
        put('date', '결제일', has && (same1 ? C.repeatText({ kind: 'sub', date: d.date, repeat: 'monthly' }) + ', ' + nb(shortDate(d.date)) + '부터' : yd(d.date)), 0, d.trialEnds ? '체험 다음 날로 셈함' : '셈한 날');
        if (!same1) put('repeat', '주기', has && /^(monthly|yearly)$/.test(d.repeat) && C.repeatText({ kind: 'sub', date: d.date, repeat: d.repeat }), 0, '구독이라 매달로 봄');
        put('trialEnds', '체험', C.validDate(d.trialEnds) && md(d.trialEnds) + '까지 무료', 0, '셈한 날');
        put('', '끊는 날', C.validDate(d.cancelled) && md(d.cancelled));
      } else {
        put('date', '날짜', has && yd(d.date), 0, rep ? '반복으로 셈함' : '셈한 날'); put('time', '시간', d.time && spanT(d));
        if (rep) {
          var it = toItem(Object.assign({}, d, { title: d.title || '모임' })), all = it ? C.occ(it, d.date, C.addDays(d.date, 800)) : [];
          put('repeat', '반복', C.repeatText(d) + (C.validDate(d.until) ? ', ' + md(d.until) + '까지' : ''), 0, '글에 적힌 날짜로 셈함');
          if (all.length === 1) table.appendChild(h('span', { class: 'mc-miss', text: '이대로면 ' + md(all[0].date) + ' 한 번만 들어가요' }));
          if (d.skips && d.skips.length && !(Array.isArray(d.notes) && d.notes.some(function (n) { return /쉬는 날/.test(n.t); }))) put('skips', '쉬는 날', d.skips.map(md).join(', '));
        }
        Object.keys(d.moves || {}).sort().forEach(function (k) { var v = d.moves[k] || {}; put('', md(k), C.ro([C.validDate(v.date) && v.date !== k ? md(v.date) : '', v.time ? nb(C.korT(v.time)) : '', v.place].filter(Boolean).join(' ')) + ' 바꿔요'); });
        put('place', '장소', d.place); put('with', '함께', (d.with || []).join(', ')); put('fee', '회비', d.fee && feeT(d), 'amount'); put('', '멤버십', d.pass && C.won(d.pass.amount) + ', ' + md(d.pass.until) + '까지');
        put('prep', '준비', d.prep && d.prep + (C.validDate(d.prepDue) && !/마감|까지|\d일/.test(d.prep) ? ' (' + shortDate(d.prepDue) + '까지)' : ''), ['prep', 'prepDue']); put('', '역할', d.host && '내가 여는 모임');
      }
      if (d.notes && !Array.isArray(d.notes)) Object.keys(d.notes).sort().forEach(function (k) { put('', '메모', d.notes[k] && (C.validDate(k) ? md(k) + ' ' : '') + d.notes[k]); });
      put('', '메모', d.memo);
      if (any) table.insertBefore(h('div', { class: 'ev-h', 'aria-hidden': 'true' }, h('span', { text: '이렇게 넣어요' }), h('span', { text: '글에 적힌 말' })), table.firstChild);
      table.hidden = opened || !table.firstChild;
      return q;
    }
    function paint() {
      d.dup = !d.upd && !!already(d);
      var sub = d.kind === 'sub', b = blanks(d), name = d.title || (nameless(d) ? '이름을 못 찾았어요' : '이름 없음'), N = Array.isArray(d.notes) ? d.notes : [], txt = h('span', { class: 'mc-txt' }, h('span', { class: 'mc-t' }, numTag(no), name));
      var q = tables(), inAsk = openAsks(d).concat(N.filter(function (n) { return !n.done && !n.info && n.alt; })).map(function (a) { return a.f; }).filter(function (f, i, l) { return l.indexOf(f) === i; });
      clear(main); clear(asks);
      var was = d.dup && !one ? already(d) : null, diff = was ? changesOf(was, d) : [], say = function (t, c) { txt.appendChild(h('span', { class: c || 'mc-miss', text: t })); };
      if (was) say(d.on ? d.swap ? '이미 있는 것을 바꿔요' : '이미 있는데 하나 더 넣어요' : '이미 달력에 있어요');
      if (diff.length && (d.swap || !d.on)) say(diff.join(', '), 'mc-s');
      if (d.upd && d.on) say('이미 있는 것을 이 내용으로 바꿔요');
      if (d.on) {
        if (q && q.title && d.title && d.title.replace(/[^가-힣A-Za-z0-9]/g, '').indexOf(q.title.t.replace(/[^가-힣A-Za-z0-9]/g, '')) < 0) say('글에는 ‘' + q.title.t + '’', 'mc-s soft');
        N.filter(function (n) { return !n.done && (n.info || !d.dirty && inAsk.indexOf(n.f) < 0); }).slice(0, 2).forEach(function (n) { say(n.t, n.info ? 'mc-s soft' : 'mc-miss'); });
        var must = b.must.filter(function (w) { return !inAsk.some(function (f) { return { title: '이름', date: sub ? '결제일' : '날짜', time: '시간', amount: '금액', repeat: '결제 주기', trialEnds: '체험 끝나는 날' }[f] === w; }); });
        if (!one && must.length) say(emptyWord(must));
        if (b.may.length) say(emptyWord(b.may), 'mc-s soft');
        var wk = weakNames(d);
        if (!opened) inAsk.forEach(function (f) { // 물을 것은 카드 안에서 바로 답한다
          var el = h('div', { class: 'f' }); d.redraw = again; d.quote = quote; decorate(el, d, f); if (!el.firstChild) return;
          if (f !== 'repeat' && (!el.querySelector('button') || f === 'title' || f === 'date' || f === 'until')) { if (!el.querySelector('.opts')) el.appendChild(h('div', { class: 'opts' })); el.querySelector('.opts').appendChild(h('button', { class: 'opt line', type: 'button', text: '직접 적기', onclick: function () { api.open(true, f); } })); }
          asks.appendChild(el);
        });
        if (wk.length) asks.appendChild(h('div', { class: 'mc-ck' }, h('span', { text: (d.mixed ? '한 줄에 일정이 여럿이라 섞였을 수 있어요. ' : '') + wk.join(', ') + (C.hasBatchim(wk[wk.length - 1].slice(-1)) ? '이' : '가') + ' 맞나요?' }), h('button', { type: 'button', text: '맞아요', onclick: function () { d.check = []; again(); } })));
      }
      var nx = d.on && d.addDay && N.filter(function (n) { return n.also && !n.done; })[0]; // 못 넣은 다른 날을 그 자리에서 하나 더 만든다
      if (nx) asks.appendChild(h('button', { class: 'btn sm light add-day', type: 'button', text: md(nx.also) + '에도 넣기', onclick: function () { nx.done = true; d.addDay(nx.also); } }));
      add(main, [badge(sub ? d : Object.assign({ type: 'etc' }, d), sub ? 'pay' : 'meet', d.with), txt]);
      main.disabled = !d.on; edit.hidden = !d.on && !diff.length;
      main.setAttribute('aria-expanded', String(opened)); edit.setAttribute('aria-expanded', String(opened));
      edit.textContent = !d.on && diff.length ? '바꾸기' : opened ? '접기' : '고치기'; edit.setAttribute('aria-label', name + ' ' + edit.textContent);
      if (drop) { drop.textContent = d.on ? '빼기' : d.dup ? '하나 더' : '다시 넣기'; drop.setAttribute('aria-label', name + ' ' + drop.textContent); }
      card.setAttribute('aria-label', name); card.classList.toggle('off', !d.on); card.classList.toggle('open', opened);
    }
    var api = { el: card, open: function (v, f) {
      if (v === opened) return; opened = v; if (v && onOpen) onOpen(api);
      clear(body); body.hidden = !v;
      if (v) add(body, [buildForm(d, true, again), h('button', { class: 'btn light sm mc-done', type: 'button', text: '다 고쳤어요', onclick: function () { api.open(false); edit.focus(); } })]);
      again();
      var el = v && f && body.querySelector('.f[data-k="' + f + '"] input');
      if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center' }); }
      else if (v) body.scrollIntoView({ block: 'nearest' }); else if (card.getBoundingClientRect().top < 90) card.scrollIntoView({ block: 'start' });
    } };
    paint();
    return api;
  }
  /* 붙인 글을 종이처럼 보여 주고, 읽어 낸 말에 형광펜을 긋는다. 여러 건이면 줄 앞에 번호를 붙인다. */
  function paintSource(box, text, items, open) {
    var ev = C.evidence(text, items, nowDate()), unread = ev.unread, many = items.length > 1, at = 0, any = false;
    var rows = String(text).replace(/\s+$/, '').split('\n').map(function (s, n) {
      var a = at; at += s.length + 1;
      return { s: s, a: a, un: unread.some(function (u) { return u.ln === n; }), ms: ev.marks.filter(function (m) { return m.a >= a && m.a < a + s.length; }), no: many ? ev.lines.map(function (l, i) { return l === n ? i + 1 : 0; }).filter(Boolean) : [] };
    });
    function line(r, brief) {
      var p = r.a, el = h('div', { class: 'src-l' + (r.un ? ' un' : '') }); if (r.un) brief = false; /* 안 읽은 줄은 줄이지 않는다 */
      r.no.forEach(function (n) { el.appendChild(numTag(n)); });
      function plain(a, b, first) { var s = text.slice(a, b); if (brief && s.length > 30) s = (first ? '' : s.slice(0, 8)) + ' … ' + s.slice(-12).replace(/^\S*\s/, ''); el.appendChild(doc0.createTextNode(s)); } // 표시 사이의 긴 말은 줄인다
      r.ms.forEach(function (m) { if (m.a > p) plain(p, m.a, p === r.a); el.appendChild(h('mark', { class: 'hl-' + m.f, text: text.slice(m.a, Math.min(m.b, r.a + r.s.length)) })); p = m.b; });
      if (p < r.a + r.s.length) el.appendChild(doc0.createTextNode(text.slice(p, r.a + r.s.length)));
      if (!r.s) el.appendChild(doc0.createTextNode('\u00a0'));
      return el;
    }
    function fill(brief) {
      var skip = false; clear(box); box.classList.toggle('brief', brief && !many && rows.filter(function (r) { return r.ms.length; }).length > 2); // 한 건은 표시한 줄을 한 줄씩만
      rows.forEach(function (r) { if (brief && !r.ms.length && !r.no.length && !r.un) { skip = true; return; } if (skip && window.innerHeight >= 700) { box.appendChild(h('div', { class: 'src-l gap', 'aria-label': '줄임', text: '⋯' })); } skip = false; box.appendChild(line(r, brief)); });
    }
    box.classList.toggle('all', !!open); fill(false);
    any = open || box.scrollHeight > box.clientHeight + 4;
    if (any && !open && ev.marks.length) { fill(true); box.scrollTop = 0; } // 길면 표시한 줄부터 보여 준다
    var end = box.getBoundingClientRect().top + box.clientHeight, low = any && !open ? [].filter.call(box.querySelectorAll('.src-l.un'), function (x) { return x.getBoundingClientRect().bottom > end + 2; }).length : 0; // 접힌 데 가려진 안 읽은 줄
    return { long: any, low: low, fields: ev.marks.reduce(function (o, m) { o[m.f] = 1; if (m.also) o[m.also] = 1; return o; }, {}) };
  }
  /* 넣기 창. preset: {date, with, text} / mode 'import'면 파일도 고를 수 있고 '모두 바꾸기'가 있다 */
  var ASKING = 'hanjang-asking', GUIDE = '/*GUIDE*/'; // GUIDE는 묶을 때 붙여넣기.md로 채운다
  var held = null, heldEdit = null; // 창을 잘못 닫아도 쓰던 것을 이어 쓰게 들고 있는다. 넣거나 저장하면 비운다
  // Claude에 다녀오는 글. 창이나 탭을 닫아도 하루 동안 이 기기에만 남겨 두고 이어 쓴다
  function setWait(t) { try { if (t) localStorage.setItem(ASKING, JSON.stringify({ at: Date.now(), text: t })); else localStorage.removeItem(ASKING); } catch (e) {} renderNotices(); }
  function waiting() { try { var w = JSON.parse(localStorage.getItem(ASKING) || 'null'); if (w && Date.now() - w.at < 864e5) return w.text; if (w) localStorage.removeItem(ASKING); } catch (e) {} return ''; }
  function openAdd(preset, mode) {
    preset = preset || {};
    var keep = !preset.text && !preset.title && held && held.mode === (mode || '') ? held : null;
    var sh = openSheet(mode === 'import' ? '불러오기' : preset.answer ? 'Claude의 답 넣기' : '넣기', { from: preset.from, focus: keep || preset.title ? null : preset.manual ? '.in' : '.ta', onClose: function () {
      if (preset.text) return;
      var typed = state.manual && state.drafts.some(function (d) { return d.dirty || d.title; });
      if (ta.value.trim() || typed) { clearTimeout(timer); if (ta.value.length !== lastLen) { lastLen = ta.value.length; again(); } held = { mode: mode || '', text: ta.value, state: state, folded: ta.hidden && !state.ask }; } else held = null;
    } });
    var ta = h('textarea', { class: 'ta', 'aria-label': '공지나 문자 붙여 넣는 곳', placeholder: mode === 'import' ? '저장해 둔 파일 내용이나 Claude의 답을 붙여 넣으세요' : preset.answer ? 'Claude의 답을 통째로 붙여 넣으세요' : '단톡방 공지나 결제 문자를 그대로 붙여 넣으세요\n\n예) 독서모임 1월 9일 오후 3시, 동네 책방 2층', autocapitalize: 'off', spellcheck: 'false' });
    var out = h('div', { class: 'read' }), state = { drafts: [], json: null, replace: false, editing: -1, manual: !!preset.manual }, timer = 0, tools = null, lastLen = 0;
    var fold = h('button', { class: 'pasted', type: 'button', hidden: true, 'aria-label': '붙인 글 보기', onclick: function () { showText0(true); ta.focus({ preventScroll: true }); } });
    var dupBox = h('div', { class: 'note dup', role: 'status', hidden: true });
    // 붙인 글과 견주어 보는 종이
    var srcText = h('div', { class: 'src-t', id: 'src-t' }), srcOpen = false;
    var srcMore = h('button', { class: 'src-more', type: 'button', 'aria-controls': 'src-t', onclick: function () { srcOpen = !srcOpen; paintSrc(); } });
    var srcAsk = h('button', { class: 'src-ask', type: 'button', onclick: function () { askClaude(false); } });
    var srcEdit = h('button', { class: 'src-edit', type: 'button', text: '글 고치기', onclick: function () { if (state.from) { ta.value = state.from; state.from = null; lastLen = ta.value.length; read(); } showText0(true); ta.focus({ preventScroll: true }); } });
    var src = h('section', { class: 'src', 'aria-label': '붙인 글', hidden: true }, srcText, h('div', { class: 'src-f' }, srcAsk, srcMore, srcEdit));
    function original() { return state.from || ta.value; }
    function quote(d, f, v) { if (state.manual || state.cards && !state.from) return null; if (!f) return quotesOf(original(), state.drafts, d); var x = Object.assign({}, d, { ask: [] }); x[f] = v; return (quotesOf(original(), [x], x)[f] || {}).t; }
    function unsure() { // 화면이 자주 틀리는 글: 덜 읽었거나, 여러 번 묻거나, 바뀐 것을 알리는 글
      return state.onlyOne || state.lost || state.drafts.some(function (d) { return d.mixed || (d.ask || []).length > 1 || blanks(d).must.length > 1; }) || /변경|바뀌|바뀝|바뀐|옮기|옮깁|옮겨|미뤄|미룹|미룰|연기|늦춰|당겨/.test(ta.value);
    }
    function paintSrc() {
      var its = state.json ? (state.from ? state.cards ? state.drafts : state.json.doc.items : []) : state.drafts;
      var show = !state.manual && !state.ask && its.length > 0 && !!original().trim() && (state.json ? true : ta.hidden);
      src.hidden = !show; out.classList.toggle('lit', show); if (!show) return;
      var r = paintSource(srcText, original(), its, srcOpen);
      srcMore.hidden = !r.long; srcMore.textContent = srcOpen ? '접기' : r.low ? '안 읽은 줄 ' + r.low + '개 보기' : '펼치기'; srcMore.classList.toggle('low', !!r.low && !srcOpen); srcMore.setAttribute('aria-expanded', String(srcOpen));
      srcAsk.hidden = !!(state.json || state.hard); srcAsk.classList.toggle('strong', !state.json && unsure());
      clear(srcAsk); add(srcAsk, [h('span', { text: '잘못 읽었나요?' }), ' ', h('b', { text: 'Claude에게 읽히기' })]);
      if (its.length === 1) out.querySelectorAll('.f[data-k]').forEach(function (f) { var k = f.dataset.k === 'fee' ? 'amount' : f.dataset.k; f.classList.toggle('hl', !!r.fields[k]); });
    }
    function askClaude(copyNow) { // 설명과 글을 복사해 주고, 받은 답을 기다린다. 글은 사용자가 직접 붙일 때만 밖으로 나간다
      state.ask = true; state.copied = null; var text = C.askText(GUIDE, original(), nowDate());
      setWait(original());
      if (copyNow) tryCopy(text, function () { state.copied = true; if (state.ask) draw(); }, function () { state.copied = false; if (state.ask) draw(); }); else draw();
    }
    function goClaude(cls, word) { // 복사와 Claude 열기를 한 번에. 글은 주소에 싣지 않는다
      return claudeLink(cls, word, function () { return C.askText(GUIDE, original(), nowDate()); }, function () { askClaude(false); state.copied = true; draw(); }, function () { askClaude(true); });
    }
    function leaveAsk() { state.ask = false; sh.foot.hidden = false; setWait(''); }
    function askPanel() {
      var text = C.askText(GUIDE, original(), nowDate()), say = h('div', { class: 'note', role: 'status', hidden: true }), qs = h('div', { class: 'told', hidden: true });
      var ans = h('textarea', { class: 'ta ans', 'aria-label': '받은 답을 여기에 붙이세요', placeholder: 'Claude의 답을 통째로 붙여 넣으세요', autocapitalize: 'off', spellcheck: 'false' });
      function take() {
        var v = ans.value, mine = v.trim().indexOf(GUIDE.slice(0, 40)) === 0, r = v.trim() && !mine ? findJson(v) : null;
        if (r) { state.from = original(); leaveAsk(); ta.value = v; lastLen = v.length; state.file = false; read(state.from); settle(); return; }
        clear(qs); add(qs, nothingAsks(v)); qs.hidden = !qs.firstChild;
        say.hidden = v.trim().length < 12;
        say.textContent = mine ? 'Claude에게 보낼 글이 그대로 복사돼 있어요. Claude가 준 답을 복사한 뒤 다시 눌러 주세요.' : nothingSay(v);
      }
      ans.addEventListener('input', take);
      var pasteBtn = navigator.clipboard && navigator.clipboard.readText ? h('button', { class: 'btn', type: 'button', text: '받은 답 붙이기', onclick: function () { navigator.clipboard.readText().then(function (t) { if (!t) { toast('복사해 둔 답이 없어요'); return; } ans.value = t; take(); }, function () { toast('아래 칸을 눌러 직접 붙여 주세요'); ans.focus(); }); } }) : null;
      var back = h('button', { class: 'src-edit', type: 'button', text: '돌아가기', onclick: function () { leaveAsk(); read(); if (state.drafts.length) settle(); else showText0(true); } });
      var man = state.copied === false ? h('textarea', { class: 'ta give', readonly: true, value: text, 'aria-label': 'Claude에게 보낼 글' }) : null;
      var p = h('div', { class: 'askp' },
        h('div', { class: 'askp-h' }, h('strong', { text: 'Claude에게 읽히기' }), back),
        h('ol', {},
          h('li', {}, h('p', { text: man ? '여기서는 바로 복사할 수 없어요. 골라 둔 글을 복사해서 Claude에 붙여 보내세요.' : state.copied ? '글을 복사했어요. Claude에 붙여 넣고 보내세요.' : '누르면 글이 복사되고 Claude가 열려요. 거기에 붙여 넣고 보내세요.' }), man,
            h('div', { class: 'askp-b' }, goClaude('btn sm' + (state.copied ? ' light' : ''), state.copied ? '다시 복사하고 열기' : '복사하고 Claude 열기'))),
          h('li', {}, h('p', { text: 'Claude의 답을 복사해서 돌아오세요.' }), pasteBtn, ans, say, qs)));
      if (man) setTimeout(function () { man.focus({ preventScroll: true }); man.select(); }, 40);
      return p;
    }
    // 넣을 것이 없는 답. 어느 칸에 붙였든 같은 말로 알린다
    function nothing(v) { return /"items"\s*:\s*\[\s*\]/.test(v); }
    function nothingSay(v) { return nothing(v) ? 'Claude가 넣을 것이 없다고 했어요. 물어본 것이 있으면 Claude에게 답하고, 새로 받은 답을 붙여 주세요.' : '달력에 넣을 내용이 안 보여요. Claude의 답을 처음부터 끝까지 복사해 주세요.'; }
    function nothingAsks(v) { var n = nothing(v) ? C.answerNotes(v) : { asks: [], infos: [] }; return [sayList(n.asks, 'Claude가 물어본 것'), sayList(n.infos, 'Claude가 알려 준 것')]; }
    function sayList(list, head) { return list.length ? [h('strong', { text: head }), h('ul', {}, list.map(function (x) { return h('li', { text: x }); }))] : []; }
    function leftOut(text, its) { // 글에는 있는데 결과에 없는 줄과 값
      var ev = C.evidence(text, its, nowDate()), noted = its.map(function (d) { return Array.isArray(d.notes) ? d.notes.map(function (n) { return n.t; }).join(' ') : ''; }).join(' ').replace(/\s/g, '');
      return ev.unread.map(function (u) { return u.text.length > 90 ? u.text.slice(0, 88) + '…' : u.text; }).concat(ev.missed.filter(function (m) { return !ev.unread.some(function (u) { return u.ln === m.ln; }); }).map(function (m) {
        return { t: (m.f === 'end' ? '끝나는 시간 ' : '') + m.text, k: m.text.replace(/\s|\(.*/g, '') };
      }).filter(function (m) { return noted.indexOf(m.k) < 0; }).map(function (m) { return m.t; }));
    }
    function unseen() { // 화면이 혼자 읽은 것의 마지막 확인
      var list = leftOut(ta.value, state.drafts); state.lost = list.length > 0; if (!list.length) return null;
      var box = h('div', { class: 'told lost', role: 'status' }); add(box, sayList(list, '글에는 있는데 넣지 않은 것이 있어요'));
      box.appendChild(h('div', { class: 'told-f' }, h('span', { text: '필요한 것이면 Claude에게 읽히거나 한 줄씩 따로 붙여 주세요.' }), state.drafts.some(function (d) { return d.mixed && weakOf(d).length; }) || state.hard ? null : h('button', { type: 'button', text: 'Claude에게 읽히기', onclick: function () { askClaude(false); } })));
      return box;
    }
    function told() { // Claude가 답에 적은 물음과, 글에는 있는데 답에 없는 것을 확인 목록 위에 꺼내 놓는다
      if (!state.cards) return null;
      var n = C.answerNotes(ta.value), said = n.asks.concat(n.infos).join(' ').replace(/\s/g, ''), box = h('div', { class: 'told', role: 'status' });
      var miss = state.from ? leftOut(state.from, state.drafts).filter(function (m) { return said.indexOf(m.replace(/^끝나는 시간 /, '').replace(/\s/g, '')) < 0; }) : [];
      add(box, sayList(n.asks, 'Claude가 확인해 달라고 했어요'));
      add(box, sayList(miss, '글에는 있는데 답에는 없어요'));
      add(box, sayList(n.infos, 'Claude가 알려 준 것'));
      if (!box.firstChild) return null;
      if (n.asks.length || miss.length) box.appendChild(h('div', { class: 'told-f' }, h('span', { text: state.from ? 'Claude에게 답하거나 다시 물어보고, 새로 받은 답을 붙이면 돼요.' : '아래에서 바로 고쳐도 돼요.' }), state.from ? h('button', { type: 'button', text: '새 답 붙이기', onclick: function () { ta.value = state.from; state.from = null; state.json = null; state.cards = false; askClaude(false); } }) : null));
      return box;
    }
    /* 취소 공지: 달력에서 이름이나 날짜가 맞는 모임을 찾아 지울 수 있게 보여 준다. mixed면 다른 일정과 섞인 글이라 둘 다 맞을 때만 */
    function cancelBox(text, mixed) {
      if (mixed) text = text.split(/\n\s*\n|\n(?=\s*\[)/).filter(function (p) { return /취소|휴강|쉽니다|쉬어|연기/.test(p); }).join('\n\n');
      var now = nowDate(), norm = function (s) { return String(s || '').replace(/[^가-힣A-Za-z0-9]/g, '').toLowerCase(); }, tx = norm(text), hits = [];
      var ds = C.evidence(text, [], now).cand, days = ds.day.concat(ds.date.filter(function (c) { return ds.day.indexOf(c) < 0; })).filter(function (c) { return !c.due; }).map(function (c) { return c.ok; });
      var wk = /(이번|다음)\s?주(?!\s?[월화수목금토일](?:요일|욜|\s|$))/.exec(text), mon = C.addDays(now, -((C.dow(now) + 6) % 7) + (wk && wk[1] === '다음' ? 7 : 0));
      if (!days.length && wk) days.push(function (v) { return v >= mon && v <= C.addDays(mon, 6); });
      S.doc.items.forEach(function (x) {
        if (x.kind !== 'meet' || isEx(x)) return;
        var occ = C.occ(x, now, C.addDays(now, 180)); if (!occ.length) return;
        var name = norm(x.title).length > 1 && tx.indexOf(norm(x.title)) >= 0 || x.title.split(/[\s\[\]()·,]+/).some(function (w) { return w.length > 1 && !/^(정기|월례|신년|송년|우리|친구들?|제?\d+(회|기|차|번째)?|.*(모임|수업|레슨|스터디|클래스|정모|번개|파티|동호회|약속|강의|클럽))$/.test(w) && tx.indexOf(norm(w)) >= 0; });
        var on = []; days.forEach(function (ok) { var o = occ.filter(function (q) { return ok(q.date); })[0]; if (o && on.indexOf(o) < 0) on.push(o); });
        if (name || on.length) (on.length ? on : [occ[0]]).forEach(function (o) { hits.push({ x: x, o: o, both: name && on.length > 0 }); });
      });
      var both = hits.filter(function (q) { return q.both; }); if (both.length || mixed) hits = both;
      if (!hits.length) return null;
      hits = hits.sort(function (a, b) { return a.o.date < b.o.date ? -1 : a.o.date > b.o.date ? 1 : 0; }).slice(0, 5);
      var box = h('div', { class: 'cx' }, h('strong', { text: hits.length > 1 ? '취소됐다는 글 같아요. 어느 모임인가요?' : '이 모임이 취소됐다는 글 같아요' }));
      hits.forEach(function (q) {
        var rep = q.x.repeat !== 'none', word = rep ? '이날만 지우기' : '이 모임 지우기';
        box.appendChild(h('div', { class: 'cx-r' }, badge(q.x, 'meet', q.x.with), h('div', { class: 'row-main' }, h('div', { class: 'row-t', text: q.x.title }), h('div', { class: 'row-s' }, dots([shortDate(q.o.date), q.o.time ? nb(C.korT(q.o.time)) : null, rep ? C.repeatText(q.x) : null]))),
          h('button', { class: 'btn sm', type: 'button', text: word, 'aria-label': q.x.title + ' ' + shortDate(q.o.date) + ' ' + word, onclick: function () {
            commit(function (doc) { var x = byId(q.x.id); if (!rep) return removeItem(doc, x.id); if (x.skips.indexOf(q.o.orig) < 0) x.skips.push(q.o.orig); delete x.moves[q.o.orig]; }, rep ? q.x.title + ', ' + shortDate(q.o.date) + ' 하루만 지웠어요' : q.x.title + ' 지웠어요');
            if (mixed) { box.remove(); return; }
            held = null; setWait(''); closeAll(); afterAdd([C.ym(q.o.date)]);
          } })));
      });
      return box;
    }
    function askBig(line) { return ta.value.trim().length < 6 ? null : h('div', { class: 'askbig' }, h('span', { text: line }), h('button', { class: 'btn sm', type: 'button', text: 'Claude에게 읽히기', onclick: function () { askClaude(false); } })); }
    function resume() { // 쓰던 것을 그대로 다시 편다
      state = keep.state; ta.value = keep.text; lastLen = keep.text.length;
      var row = h('div', { class: 'kept' }, h('span', { text: '쓰던 것을 그대로 남겨 뒀어요' }), h('button', { type: 'button', text: '비우기', onclick: function () { held = null; setWait(''); sh.close(true); openAdd(preset, mode); } }));
      sh.body.insertBefore(row, sh.body.firstChild);
      if (state.manual) { ta.hidden = true; if (tools) tools.hidden = true; } else if (keep.folded) showText0(false);
      draw();
    }
    function showText0(on) { // 다 읽은 글은 첫 줄만 남기고 접는다
      ta.hidden = !on; fold.hidden = on || !state.json; if (tools) tools.hidden = !on || state.manual;
      if (!on) { clear(fold); add(fold, [h('span', { class: 'pasted-t', text: state.json ? jsonName() : ta.value.trim().split('\n')[0].slice(0, 80) }), h('b', { text: state.json ? '내용 보기' : '글 고치기' })]); }
      ta.scrollTop = 0; paintSrc(); if (on) fitTa(ta);
    }
    function jsonName() { var t = ta.value.trim(); return state.file || /^\{/.test(t) && /"(rev|people|usdKrw)"\s*:/.test(t) ? '저장해 둔 파일' : 'Claude의 답'; }
    function settle() { // 붙여 넣어 읽고 나면 확인할 것이 맨 위에 오게 한다
      if (state.drafts.length || state.json) showText0(false);
      ta.scrollTop = 0; sh.body.scrollTop = 0;
    }
    var go = h('button', { class: 'btn', type: 'button', text: '달력에 넣기', disabled: true }), why = h('div', { class: 'hint', style: 'text-align:center;margin:0 0 8px', hidden: true });
    var more = h('button', { class: 'also', type: 'button', text: '하나 더 넣기', hidden: true, onclick: function () { put(false); } });
    function blankDraft(kind) { return { kind: kind || 'meet', title: kind && preset.title || '', type: kind && preset.type || 'etc', date: preset.date || null, time: null, place: '', repeat: kind === 'sub' ? 'monthly' : 'none', with: (preset.with || []).slice(), currency: 'KRW', ask: [], notes: [] }; }
    function read(from) { // from: Claude의 답을 읽을 때 견주어 볼 처음 글
      var text = ta.value; state.from = from || null;
      state.json = text.trim() ? findJson(text) : null; state.editing = -1;
      state.cards = !!state.json && mode !== 'import' && jsonName() === 'Claude의 답'; // Claude의 답은 화면이 읽은 것과 같은 카드로 보여 준다
      if (state.cards) {
        var have = {}; S.doc.items.forEach(function (x) { have[x.id] = 1; });
        state.skip = null; state.left = []; state.onlyOne = false; state.maybe = null;
        state.drafts = state.json.doc.items.map(function (x) { var d = C.clone(x), was = have[x.id] ? C.clone(byId(x.id)) : null; if (was && was.kind === d.kind) { Object.keys(was).forEach(function (k) { var v = d[k]; if (v === null || v === undefined || v === '' || typeof v === 'object' && !Object.keys(v).length) d[k] = was[k]; }); } d.fromText = true; d.on = true; d.upd = !!have[d.id]; // 답에 없는 칸은 달력에 적어 둔 것을 지킨다
          d.open = !!(d.end || d.fee || d.prep || d.prepDue || d.trialEnds); return d; });
        if (state.drafts.length > 1) state.drafts.forEach(function (d) { d.dup = !d.upd && !!already(d); d.on = !d.dup; });
        return draw();
      }
      if (state.json) { pickDups(); state.drafts = []; return draw(); }
      if (mode === 'import') { state.drafts = []; state.skip = C.jsonish(text) ? 'json' : 'empty'; return draw(); }
      var r = text.trim() ? C.parseAll(text, S.fakeNow || undefined) : { items: [], skip: 'empty' };
      state.skip = r.skip; state.left = r.left || []; state.onlyOne = !!r.onlyOne; state.maybe = r.maybe || null;
      r.items.forEach(function (it) { knowMeet(it, text); });
      state.drafts = r.items.map(function (it) { it.fromText = true; it.on = true; it.open = !!(it.end || it.fee || it.prep || it.prepDue || it.trialEnds); if (preset.date && !it.date && !(it.ask || []).some(function (a) { return a.f === 'date' && a.opts && a.opts.length; })) { it.date = preset.date; it.ask = (it.ask || []).filter(function (a) { return a.f !== 'date'; }); } if (preset.with && preset.with.length && it.kind === 'meet') it.with = C.cleanNames((it.with || []).concat(preset.with)); if (it.kind === 'sub' && it.repeat === null) it.repeat = undefined; return it; });
      state.drafts.forEach(function (d) { d.addDay = function (day) { var e = Object.assign({}, d, { date: day, place: '', ask: [], notes: [{ f: 'place', t: '이름과 시간은 앞의 것과 같게 넣었어요. 장소를 확인해 주세요' }], check: [], dup: false, on: true, addDay: null }); state.drafts.splice(state.drafts.indexOf(d) + 1, 0, e); draw(); }; });
      var d0 = r.items.length === 1 ? r.items[0] : null, w0 = d0 && already(d0), was = state.hard;
      state.hard = C.hard(text, r, nowDate(), !!w0 && !(d0.ask || []).length && changesOf(w0, d0).length === 1); if (!state.hard || !was) state.peek = false; // 이미 있는 일정에서 한 칸만 바뀐 것이 분명하면 바로 보여 준다
      if (state.drafts.length > 1) state.drafts.forEach(function (d) { d.dup = !!already(d); d.on = !d.dup; }); // 이미 있는 것은 빼 두고 묻는다
      if (!state.drafts.length && text.trim() && !r.skip) state.drafts = [Object.assign(blankDraft(), { on: true, fromText: true })];
      draw();
    }
    function pickDups() { var ids = {}; S.doc.items.forEach(function (x) { ids[x.id] = 1; }); state.dups = state.json.doc.items.map(function (x) { return !ids[x.id] && !!already(x); }); state.eq = state.json.doc.items.map(function (x) { return !!ids[x.id] && sameItem(x, byId(x.id)); }); state.picks = state.dups.map(function (x, i) { return state.replace || !x && !state.eq[i]; }); }
    function chosen() { return state.drafts.filter(function (d) { return d.on; }); }
    function check() {
      var n, bad = ''; paintSrc(); paintOn();
      if (state.json && !state.cards) { n = state.picks.filter(Boolean).length; go.textContent = state.replace ? '모두 바꾸기' : n + '개 넣기'; go.disabled = !n; why.hidden = !!n || !state.eq.every(Boolean); why.textContent = '모두 지금 달력과 같아요'; return; }
      var list = chosen(), all = state.drafts.length; n = list.length;
      list.forEach(function (d) { if (!bad && (bad = problem(d)) && all > 1) bad = (d.title || '이름 없음') + ': ' + bad; });
      go.textContent = all > 1 && n ? (n === all ? n + '개 모두 넣기' : n + '개 넣기') : '달력에 넣기'; go.disabled = !n || !!bad;
      var dup = all === 1 && n && !list[0].upd && already(list[0]);
      if (all === 1 && n && list[0].upd) go.textContent = '이 내용으로 바꾸기';
      clear(dupBox); dupBox.hidden = !dup;
      more.hidden = !dup;
      if (dup) { var diff = changesOf(dup, list[0]), one = onceOf(dup, list[0]); dupBox.appendChild(h('span', { text: '“' + dup.title + '”' + (dup.kind === 'sub' ? ' 구독이' : ', ' + shortDate((one || dup).repeat !== 'none' && !one ? list[0].date : (one || dup).date) + ' 일정이') + ' 이미 있어요.' + (diff.length ? ' ' + diff.join(', ') : ' 적힌 내용도 같아요.') + (one && diff.length ? ' (이날만 바꿔요)' : '') })); if (!bad) go.textContent = '이 내용으로 바꾸기'; state.same = !diff.length && !list[0].dirty; } else state.same = false;
      var q = all === 1 && n ? openAsks(list[0]) : [];
      if (q.length) { // 위에 물어본 것이 남아 있으면 무엇을 답하면 되는지 그대로 말한다
        var pk = [], wr = [], eul = function (l) { z = l[l.length - 1]; return l.join(', ') + (C.hasBatchim(z.charAt(z.length - 1)) ? '을' : '를'); }, w = q.map(function (a) { var nm = { date: list[0].kind === 'sub' ? '결제일' : '날짜', time: '시간', place: '장소', title: '이름', trialEnds: '체험 끝나는 날', amount: '금액', repeat: a.meet ? '반복' : '결제 주기', until: '끝나는 날' }[a.f], to = a.opts && a.opts.some(function (o) { return o !== '모임'; }) ? pk : wr; if (nm && to.indexOf(nm) < 0) to.push(nm); return nm; }).filter(function (x, i, l) { return x && l.indexOf(x) === i; }), z;
        if (w.length) bad = '위에서 ' + (pk.length ? eul(pk) + (wr.length ? ' 고르고 ' : ' 골라 주세요') : '') + (wr.length ? eul(wr) + ' 적어 주세요' : '');
      }
      if (q.length && !problem(list[0]) && !timeless(list[0])) bad = nameless(list[0]) ? '이름을 안 적으면 ‘모임’으로 넣어요' : q[0].meet ? '반복를 안 고르면 한 번만 넣어요' : q[0].f === 'until' ? '끝나는 날을 안 고르면 계속 반복돼요' : '위에 물어본 칸은 비운 채로 넣어요';
      var tl = list.filter(timeless).length;
      if (tl && !bad.replace(/^위에서.*/, '') && !(all === 1 && problem(list[0]))) { if (all === 1 && !dup && !list[0].upd) { go.textContent = '시간 없이 넣기'; bad = '위에서 시간을 고르면 같이 넣어요'; } else if (all > 1) bad = '시간이 비어 있는 ' + tl + '개는 시간 없이 들어가요'; }
      if (!n && all > 1 && state.drafts.every(function (d) { return d.dup; })) { why.hidden = false; why.textContent = '모두 이미 달력에 있어요'; return; }
      if (!bad && n && S.doc.example) bad = '넣으면 보고 계신 예시는 사라져요';
      why.hidden = !bad || !n; why.textContent = bad;
      if (state.same) { go.textContent = '그대로 두기'; go.disabled = false; why.hidden = true; } // 똑같은 글을 또 붙였다
    }
    function hardBox() { // 화면이 자주 틀리는 글이면 Claude를 먼저 권하고, 화면이 읽은 것은 접어 둔다
      return h('div', { class: 'hard' }, h('strong', { text: state.hard }), goClaude('btn', 'Claude에게 읽히기'), h('p', { text: '누르면 글이 복사되고 Claude가 열려요. 붙여 넣고 보낸 뒤, 받은 답을 복사해서 돌아오세요.' }),
        h('button', { class: 'peek', type: 'button', 'aria-expanded': String(!!state.peek), onclick: function () { state.peek = !state.peek; draw(); } }, state.peek ? '찾은 일정 접기' : '찾은 일정 보기'));
    }
    function draw() {
      var had = out.childNodes.length > 0 && !out.querySelector('.note');
      sh.body.classList.toggle('has-read', !!state.drafts.length && !state.manual);
      sh.body.classList.toggle('many', state.drafts.length > 1); setTimeout(function () { fitTa(ta); }, 0);
      clear(out); dupBox.hidden = true; sh.foot.hidden = false; out.classList.toggle('fresh', !had);
      if (state.ask) { src.hidden = true; ta.hidden = true; fold.hidden = true; if (tools) tools.hidden = true; sh.foot.hidden = true; out.appendChild(askPanel()); return; }
      if (state.json && !state.cards) {
        var items = state.json.doc.items, have = {}; S.doc.items.forEach(function (x) { have[x.id] = 1; });
        if (mode === 'import' && !preset.noReplace) {
          out.appendChild(h('div', { class: 'seg', role: 'group', 'aria-label': '넣는 방법', style: 'margin-bottom:12px' },
            h('button', { type: 'button', 'aria-pressed': String(!state.replace), text: '지금 달력에 더하기', onclick: function () { state.replace = false; pickDups(); draw(); } }),
            h('button', { type: 'button', 'aria-pressed': String(state.replace), text: '모두 바꾸기', onclick: function () { state.replace = true; pickDups(); draw(); } })));
          if (state.replace) out.appendChild(h('div', { class: 'note', style: 'margin:0 0 12px', text: '지금 달력에 있는 것을 모두 지우고 이것으로 바꿔요. 넣은 뒤에 되돌릴 수 있어요.' }));
        }
        out.appendChild(h('div', { class: 'read-h' }, h('span', { text: items.length + '개를 찾았어요.' })));
        var box = h('div', { class: 'picks' });
        items.forEach(function (it, i) { box.appendChild(pickRow(it, !have[it.id], state.picks[i], function (v) { state.picks[i] = v; check(); }, null, null, !state.replace && state.dups[i], state.from && items.length > 1 ? i + 1 : 0)); });
        out.appendChild(box);
        if (state.json.bad) out.appendChild(h('div', { class: 'note', text: '읽지 못한 것 ' + state.json.bad + '개는 빼고 넣어요.' }));
        return check();
      }
      if (!state.drafts.length) {
        var cx = state.skip === 'cancel' ? cancelBox(ta.value) : null; sh.foot.hidden = !!cx;
        if (state.skip === 'cancel') { var tv = ta.value, rest = C.evidence(tv, [], nowDate()).missed.filter(function (m) { return m.f === 'date' && !/취소|휴강|쉽니다|쉬어|쉬|연기/.test(tv.slice(Math.max.apply(null, ['.', '!', '?', '\n'].map(function (q) { return tv.lastIndexOf(q, m.a - 1); })) + 1).split(/[.!?\n]/)[0]); }).map(function (m) { return m.text; }); if (rest.length) out.appendChild(h('div', { class: 'told lost', role: 'status' }, sayList(rest, '취소된 날 말고 다른 날도 적혀 있어요'), h('div', { class: 'told-f' }, h('span', { text: '달력에 없는 모임이면 그 줄만 따로 붙여 주세요.' })))); }
        if (cx) out.appendChild(cx); else if (state.skip === 'cancel') out.appendChild(h('div', { class: 'note', text: '모임이 취소됐다는 글 같아요. 달력에는 맞는 모임이 없어요.' + (S.doc.items.some(isEx) ? ' 지금 보이는 것은 예시예요.' : '') }));
        else if (state.skip === 'parcel') out.appendChild(h('div', { class: 'note', text: '택배나 배송 안내 같아요. 모임이나 구독이 아니라서 넣지 않았어요.' }));
        else if (state.skip === 'refund') out.appendChild(h('div', { class: 'note', text: '결제가 취소됐다는 글 같아요. 넣을 것은 없어요.' }));
        else if (state.skip === 'ad') out.appendChild(h('div', { class: 'note', text: '광고 문자 같아요. 달력에 넣지 않았어요.' }));
        else if (state.skip === 'once') out.appendChild(h('div', { class: 'note', text: '한 번만 낸 돈 같아요. 반복해서 나가는 돈이 아니라 넣지 않았어요.' }));
        else if (state.skip === 'later') out.appendChild(h('div', { class: 'note', text: '아직 날짜가 정해지지 않은 글 같아요. 정해지면 그때 넣어 주세요.' }));
        else if (state.skip === 'chat') out.appendChild(h('div', { class: 'note', text: '일정이 안 보여요. 날짜나 시간, 장소가 적힌 글을 붙여 넣어 주세요.' }));
        if (state.skip === 'json') { add(out, h('div', { class: 'note', role: 'status', text: nothingSay(ta.value) })); var na = h('div', { class: 'told' }); add(na, nothingAsks(ta.value)); if (na.firstChild) out.appendChild(na); return check(); }
        if (state.skip && state.skip !== 'empty' && state.skip !== 'refund' && !cx) { var big = askBig('일정이 있는 글이라면 Claude에게 맡겨 볼까요?'); if (big) out.appendChild(big); }
        if (state.skip && state.skip !== 'empty') out.appendChild(h('button', { class: 'morebtn', type: 'button', text: '그래도 직접 적어서 넣기', onclick: function () { var mb = state.maybe && state.maybe[0]; state.drafts = [mb ? Object.assign(mb, { on: true, fromText: true }) : Object.assign(blankDraft(), { on: true })]; draw(); } }));
        return check();
      }
      if (state.hard && !state.json && !state.manual) {
        if ((state.left || []).indexOf('cancel') >= 0) add(out, cancelBox(ta.value, true));
        out.appendChild(hardBox());
        if (!state.peek) { sh.foot.hidden = true; src.hidden = true; if (ta.hidden) { fold.hidden = false; clear(fold); add(fold, [h('span', { class: 'pasted-t', text: ta.value.trim().split('\n')[0].slice(0, 80) }), h('b', { text: '글 고치기' })]); } return; }
        fold.hidden = true;
      }
      var LEFT = { parcel: '택배 안내', refund: '결제가 취소됐다는 문자', cancel: '쉬거나 취소된 날', ad: '광고 문자', once: '한 번만 낸 돈', later: '날짜가 아직 정해지지 않은 글', chat: '일정이 안 보이는 글' };
      var skipped = (state.left || []).map(function (x) { return LEFT[x]; }).filter(function (x, i, l) { return x && l.indexOf(x) === i; });
      var gone = skipped.length ? h('div', { class: 'note', text: '같이 붙인 글에서 이런 것은 뺐어요: ' + skipped.join(', ') }) : null;
      var lost = !state.json && ta.value.trim() ? unseen() : null; if (lost) state.onlyOne = false;
      if (state.onlyOne) gone = [h('div', { class: 'note', text: '글에 적힌 것이 더 있는 것 같은데 ' + (state.drafts.length > 1 ? state.drafts.length + '개만' : '하나만') + ' 읽었어요. 빠진 것은 Claude에게 읽히거나 한 줄씩 따로 붙여 주세요.' }), gone];
      if (state.cards) add(out, told());
      if (!state.json && !state.hard && (state.left || []).indexOf('cancel') >= 0) add(out, cancelBox(ta.value, true));
      if (state.cards && state.json.bad) out.appendChild(h('div', { class: 'note', style: 'margin:0 0 12px', text: '답에서 읽지 못한 것 ' + state.json.bad + '개는 뺐어요.' }));
      if (state.drafts.length === 1) {
        var d1 = state.drafts[0], bare = state.manual || !d1.title && !d1.date && !openAsks(d1).length; // 읽은 것이 없으면 바로 적는다
        add(out, [bare ? buildForm(d1, true, check) : readCard(d1, check, null, 0, true, quote).el, lost, gone]); return check();
      }
      add(out, lost);
      out.appendChild(h('div', { class: 'mc-h' }, h('strong', { text: state.drafts.length + '개를 찾았어요' }), h('span', { text: state.drafts.some(function (d) { return d.dup; }) ? '이미 있는 ' + state.drafts.filter(function (d) { return d.dup; }).length + '개는 빼 뒀어요. 바뀐 것이 있으면 ‘바꾸기’, 따로 넣으려면 ‘하나 더’를 누르세요.' : '맞는지 보고, 틀린 곳은 눌러서 고쳐 주세요.' })));
      var cards = [], list = h('div', { class: 'mcards' }), openCard = null;
      state.drafts.forEach(function (d, i) {
        cards.push(readCard(d, check, function (me) { var was = openCard; openCard = me; if (was && was !== me) was.open(false); }, ta.value.trim() && (!state.cards || state.from) ? i + 1 : 0, false, quote)); list.appendChild(cards[i].el);
      });
      add(out, [list, gone]);
      check();
    }
    function again() { read(state.from && findJson(ta.value) ? state.from : null); } // Claude의 답을 고쳐도 견주어 볼 글은 놓치지 않는다
    ta.addEventListener('input', function () { fitTa(ta); var big = ta.value.length - lastLen >= 12; clearTimeout(timer); timer = setTimeout(function () { lastLen = ta.value.length; state.file = false; again(); if (big) settle(); }, big ? 30 : 220); }); // 한꺼번에 길게 들어오면 붙여 넣은 글이다
    go.addEventListener('click', function () { put(true); });
    function put(swap) {
      if (swap && state.same) { held = null; setWait(''); closeAll(); toast('달력은 그대로예요'); return; }
      if (state.json && !state.cards) {
        var items = state.json.doc.items.filter(function (x, i) { return state.picks[i]; }), res, months = items.map(function (x) { return C.ym(x.date); }).sort();
        commit(function (doc) {
          if (state.replace) { doc.items = []; doc.people = state.json.doc.people || {}; doc.usdKrw = state.json.doc.usdKrw || doc.usdKrw; doc.wish = state.json.doc.wish || []; delete doc.example; }
          else { addWish(doc, state.json.doc.wish); if (state.json.doc.usdKrw && !doc.usdKrw) doc.usdKrw = state.json.doc.usdKrw; Object.keys(state.json.doc.people || {}).forEach(function (n) { if (!doc.people[n]) doc.people[n] = state.json.doc.people[n]; }); }
          res = C.mergeItems(doc, items);
        }, state.replace ? '모두 바꿨어요' : items.length + '개를 넣었어요', false, true);
        held = null; setWait(''); closeAll(); afterAdd(months);
        return;
      }
      var list = chosen(), all = state.drafts.length, made = list.map(toItem), to = list.map(function (d) { var w = !d.upd && (all === 1 ? swap : d.swap) ? already(d) : null; return w ? w.id : null; });
      if (made.some(function (x) { return !x; })) return;
      if (to.some(Boolean)) { // 이미 있는 것을 바꾼다
        commit(function (doc) { var fresh = []; made.forEach(function (it, i) { if (to[i]) swapIn(byId(to[i]), it, list[i]); else fresh.push(it); }); C.mergeItems(doc, fresh); }, made.length > 1 ? made.length + '개를 넣거나 바꿨어요' : brief(made[0].title) + ' 바꿨어요', false, true);
        held = null; setWait(''); closeAll(); afterAdd(made.map(function (x) { return C.ym(x.date); }).sort(), made.map(function (x) { return x.date; }));
        return;
      }
      commit(function (doc) { if (state.cards) C.mergeItems(doc, made); else made.forEach(function (it) { doc.items.push(it); }); }, made.length > 1 ? made.length + '개를 넣었어요' : brief(made[0].title) + ' 넣었어요', false, true);
      var at = made.map(function (x) { var n = C.nextOf(x, nowDate()); return n ? n.date : x.date; });
      held = null; setWait(''); closeAll(); afterAdd(at.map(C.ym).sort(), at);
    }
    if (!preset.manual) {
      tools = h('div', { class: 'textbtns', style: 'justify-content:flex-start;margin-top:4px' });
      if (navigator.clipboard && navigator.clipboard.readText) tools.appendChild(h('button', { type: 'button', text: '복사한 글 붙여넣기', onclick: function () { navigator.clipboard.readText().then(function (t) { if (t) { ta.value = t; lastLen = t.length; read(); settle(); } else toast('복사해 둔 글이 없어요'); }, function () { toast('여기서는 직접 붙여 넣어 주세요'); ta.focus(); }); } }));
      if (mode === 'import') {
        var file = h('input', { type: 'file', accept: '.json,application/json,text/plain', style: 'display:none' });
        file.addEventListener('change', function () { var f = file.files && file.files[0]; if (!f) return; if (f.size > 5e6) { toast('파일이 너무 커요'); return; } var rd = new FileReader(); rd.onload = function () { state.file = true; ta.value = String(rd.result || ''); lastLen = ta.value.length; read(); settle(); if (!state.json) toast('한장달력 파일이 아니에요'); }; rd.readAsText(f); });
        tools.appendChild(h('button', { type: 'button', text: '파일 고르기', onclick: function () { file.click(); } })); tools.appendChild(file);
      } else tools.appendChild(h('button', { type: 'button', text: '글 없이 직접 적기', onclick: function () { state.manual = true; state.drafts = [Object.assign(blankDraft(), { on: true })]; ta.hidden = true; tools.hidden = true; draw(); var f = out.querySelector('.in'); if (f) f.focus(); } }));
      tools.appendChild(h('button', { class: 'src-done', type: 'button', text: '다 고쳤어요', onclick: function () { clearTimeout(timer); if (ta.value.length !== lastLen) { lastLen = ta.value.length; again(); } settle(); } }));
      add(sh.body, [fold, ta, tools, src]);
    }
    var onDay = preset.date && !preset.text ? h('div', { class: 'onday', role: 'status' }) : null;
    function paintOn() { // 날짜를 눌러 열었으면 어느 날에 넣는지 보여 준다
      if (!onDay) return;
      var other = state.drafts.some(function (d) { return d.on !== false && d.date && d.date !== preset.date; });
      clear(onDay); onDay.hidden = !!(state.ask || state.json); onDay.classList.toggle('off', other);
      add(onDay, [icon('cal'), h('span', { text: other ? '글이나 칸에 적힌 날짜로 넣어요' : C.korD(preset.date) + '에 넣어요' })]);
    }
    if (onDay) sh.body.insertBefore(onDay, sh.body.firstChild);
    add(sh.body, [dupBox, out]);
    sh.setFoot(why, go, more); setTimeout(function () { fitTa(ta); }, 0);
    if (keep) resume();
    else if (preset.manual) { state.drafts = [Object.assign(blankDraft(preset.kind), { on: true })]; draw(); }
    else if (preset.text) { ta.value = preset.text; lastLen = ta.value.length; read(); if (!preset.hideText) settle(); }
    else {
      var wait = mode ? '' : waiting();
      if (wait) { ta.value = wait; lastLen = wait.length; read(); askClaude(false); } else check();
    }
    return sh;
  }
  var landing = {}; // 방금 넣어서 곧 내려앉을 날. 그 전에는 보이지 않는다
  function afterAdd(months, dates) { // 넣은 달이 지금 보는 달이 아니면 그 달로 넘겨 보여 준다
    var m = months.filter(function (x) { return x >= C.ym(nowDate()); })[0] || months[0], far = m && m !== S.view;
    if (!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) (dates || []).forEach(function (d) { landing[d] = 1; var st = doc0.querySelector('.day[data-date="' + d + '"] .stack'); if (st) st.classList.add('wait'); });
    if (far) setTimeout(function () { goMonth(m); }, 260);
    setTimeout(function () { landing = {}; doc0.querySelectorAll('.stack.wait').forEach(function (x) { x.classList.remove('wait'); }); (dates || []).forEach(function (d) { var st = doc0.querySelector('.day[data-date="' + d + '"] .stack'); if (st) { st.classList.remove('drop'); void st.offsetWidth; st.classList.add('drop'); } }); }, far ? 1250 : 240);
    window.scrollTo(0, 0); $('app').scrollTop = 0;
  }
  function openEdit(it, after, key) {
    key = key || it.id;
    var base = JSON.stringify(Object.assign({}, it, { id: 0 })), was = heldEdit && heldEdit.key === key && heldEdit.base === base ? heldEdit : null;
    var plain = function () { return JSON.stringify(Object.keys(d).filter(function (k) { return ['redraw', 'dirty', 'open', 'ask'].indexOf(k) < 0 && d[k] !== '' && d[k] !== null; }).sort().map(function (k) { return [k, d[k]]; })); };
    var sh = openSheet('고치기', { focus: was ? null : '.in', onClose: function () { heldEdit = plain() !== first ? { key: key, base: base, d: d, first: first } : null; } }), d = was ? Object.assign(was.d, { id: it.id }) : C.clone(it), first = was ? was.first : plain(), go = h('button', { class: 'btn', type: 'button', text: '이대로 저장' }), why = h('div', { class: 'hint', style: 'text-align:center;margin:0 0 8px', hidden: true });
    d.open = !!(d.fee || d.prep || d.memo || d.end || d.host || d.until || d.trialEnds || d.color);
    function check() { var bad = problem(d); go.disabled = !!bad; why.hidden = !bad; why.textContent = bad; }
    if (was) sh.body.appendChild(h('div', { class: 'kept' }, h('span', { text: '고치던 것을 그대로 남겨 뒀어요' }), h('button', { type: 'button', text: '처음부터', onclick: function () { heldEdit = null; sh.close(true); openEdit(it, after, key); } })));
    sh.body.appendChild(buildForm(d, false, check));
    go.addEventListener('click', function () { var n = toItem(d); if (!n) return; heldEdit = null; after(n); });
    sh.setFoot(why, go); check();
  }

  // ───────────────────────── 자세히 보기: 모임
  function saveOver(id, n) { var x = byId(id); ['feeBy', 'raise', 'pass'].forEach(function (k) { if (!(k in n)) delete x[k]; }); Object.assign(x, n); } // 새로 적은 내용에 없는 칸은 옛것이 남지 않게 한다
  function occOf(it, orig) { var mv = it.moves && it.moves[orig]; return { date: mv ? mv.date : orig, time: mv ? (mv.time || it.time) : it.time, place: mv && mv.place || it.place, orig: orig, item: it, kind: 'meet' }; }
  function isPast(o) { var now = nowDate(); return o.date < now || (o.date === now && o.time && (C.endAt(o.item, o.time) || o.time) <= nowTime()); }
  function removeItem(doc, id) { doc.items = doc.items.filter(function (x) { return x.id !== id; }); }
  function scopeAsk(box, q, one, all) { // 되풀이하는 모임은 어디까지 바꿀지 묻는다
    clear(box); box.hidden = false;
    add(box, [h('p', { text: q }), h('div', { class: 'btns' }, h('button', { class: 'btn sm light', type: 'button', text: '이번만', onclick: one }), h('button', { class: 'btn sm light', type: 'button', text: '앞으로 전부', onclick: all }))]);
    box.querySelector('button').focus();
  }
  function openMeet(id, orig, focus) {
    var it = byId(id); if (!it) return;
    if (!orig) { var nx = C.nextOf(it, nowDate()); orig = nx ? nx.orig : it.date; }
    var sh = openSheet('모임', { focus: focus });
    function draw() {
      it = byId(id); if (!it) { sh.close(); return; }
      var o = occOf(it, orig), b = clear(sh.body), now = nowDate(), who = C.whoAt(it, orig), rep = it.repeat !== 'none';
      b.appendChild(h('div', { class: 'dt-head' }, badge(it, 'meet', who), h('div', null, h('div', { class: 'dt-title', text: meetName(it, who) }), h('div', { class: 'dt-when', text: C.whenText(o) + '\u00a0· ' + nb(C.dayWord(now, o.date)) }))));
      var kv = h('dl', { class: 'kv' });
      function row(k, v) { if (v) add(kv, [h('dt', { text: k }), h('dd', { text: v })]); }
      row('반복', rep ? C.repeatText(it) + (it.until ? ' (' + shortDate(it.until) + '까지)' : '') : '');
      row('장소', o.place); row('누구와', !it.host && it.with.length > 2 ? it.with.join(', ') : '');
      row('회비', it.fee ? feeT(it) : ''); row('준비', it.prep ? it.prep + (it.prepDue ? ' (' + shortDate(it.prepDue) + '까지)' : '') : ''); row('이날 메모', (!rep || String(it.notes[orig] || '').length > 20) && it.notes[orig]); row('메모', it.memo);
      if (kv.firstChild) b.appendChild(kv);
      var pu = C.passUse(S.doc, it, now);
      if (pu) b.appendChild(h('div', { class: 'lead pass' }, h('div', { class: 'lead-k', text: pu.over ? '멤버십이 ' + shortDate(pu.until) + '에 끝났어요' : '멤버십 ' + shortDate(pu.until) + '까지' }),
        h('div', { class: 'lead-n num', text: pu.went ? '한 번에 ' + C.won(pu.per) : C.won(pu.amount) }),
        h('div', { class: 'lead-s num', text: (pu.went ? C.won(pu.amount) + ' 내고 ' + pu.went + '번 갔어요' : '아직 다녀온 기록이 없어요') + (pu.left && !pu.over ? '\u00a0· ' + nb(pu.left + '번 남음') : '') })));
      else if (!it.fee && (rep || S.doc.items.filter(function (x) { return x.kind === 'meet' && x.title === it.title; }).length > 1)) {
        var same = S.doc.items.filter(function (x) { return x.kind === 'meet' && x.title === it.title; }), ds = same.map(function (x) { return x.date; }).sort(), tmp = { date: ds[0], until: rep ? it.until : ds[ds.length - 1] }, pb = h('div', { class: 'pass-add' });
        var openP = h('button', { class: 'also', type: 'button', text: '한 시즌 낸 돈 적기', onclick: function () {
          var bad = h('p', { class: 'hint', role: 'status', hidden: true });
          clear(pb); add(pb, [passFields(tmp, function () { bad.hidden = true; }), bad, h('button', { class: 'btn sm', type: 'button', text: '적어 두기', onclick: function () { if (!tmp.pass) { bad.hidden = false; bad.textContent = tmp.passBad ? '멤버십 기간을 채워 주세요.' : '낸 돈을 적어 주세요.'; return; } commit(function () { byId(id).pass = tmp.pass; }, '멤버십을 적었어요'); draw(); } })]);
          var fi = pb.querySelector('input'); if (fi) fi.focus();
        } });
        pb.appendChild(openP); b.appendChild(pb);
      }
      // 같은 시간에 겹치는 모임
      if (o.time) {
        var clash = C.range(S.doc, o.date, o.date).filter(function (x) { if (x.kind !== 'meet' || x.item.id === it.id || !x.time) return false; var a1 = o.time, a2 = C.endAt(it, o.time) || addH(o.time, 2), b1 = x.time, b2 = C.endAt(x.item, x.time) || addH(x.time, 2); return a1 < b2 && b1 < a2; });
        if (clash.length) b.appendChild(h('div', { class: 'box warn' }, h('p', { text: '이 시간에 다른 모임이 있어요: ' + clash.map(function (x) { return x.item.title + ' ' + C.korT(x.time); }).join(', ') })));
      }
      if (rep) { // 이번 모임에만 붙이는 말 (이번 책)
        var ni = h('input', { class: 'in', type: 'text', maxlength: 200, value: (it.notes && it.notes[orig]) || '', placeholder: '예) 이번 책' });
        ni.addEventListener('change', function () { var v = ni.value.trim(); commit(function () { var x = byId(id); if (v) x.notes[orig] = v; else delete x.notes[orig]; }, null); });
        var memoF = h('label', { class: 'f' }, h('span', { text: '이번 모임 메모' }), ni); if (!isPast(o)) b.appendChild(memoF);
      }
      if (isPast(o)) {
        var went = it.went[orig], box = h('div', { class: 'box' }), yesB = null;
        if (it.host && (it.with.length || (it.came && it.came[orig]))) {
          var came = it.came && it.came[orig], names = C.cleanNames(it.with.concat(came || []));
          box.appendChild(h('h3', { text: '누가 왔나요?' }));
          var chips = h('div', { class: 'opts', style: 'margin:0 0 10px' });
          var chip = function (n) {
            came = byId(id).came[orig];
            chips.appendChild(h('button', { class: 'name tog', type: 'button', 'aria-pressed': String(!!(came && came.indexOf(n) >= 0)), text: n, onclick: function () {
              commit(function () { var x = byId(id), c = (x.came[orig] || []).slice(), i = c.indexOf(n); if (i >= 0) c.splice(i, 1); else c.push(n); x.came[orig] = c; x.went[orig] = true; }, null); draw();
            } }));
          };
          names.forEach(chip);
          box.appendChild(chips);
          var extra = h('input', { class: 'in', type: 'text', placeholder: '새로 온 사람 이름', maxlength: 20, style: 'margin-bottom:10px', enterkeyhint: 'done', 'aria-label': '새로 온 사람 이름' });
          extra.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); extra.blur(); } });
          extra.addEventListener('change', function () { var v = C.cleanNames([extra.value]); if (!v.length) return; commit(function () { var x = byId(id); x.came[orig] = C.cleanNames((x.came[orig] || []).concat(v)); if (x.with.indexOf(v[0]) < 0) x.with.push(v[0]); x.went[orig] = true; }, null); extra.value = ''; if (names.indexOf(v[0]) < 0) { names.push(v[0]); chip(v[0]); } else draw(); });
          box.appendChild(extra);
          box.appendChild(h('div', { class: 'btns' },
            h('button', { class: 'btn sm light', type: 'button', text: '모두 왔어요', onclick: function () { commit(function () { var x = byId(id); x.came[orig] = names.slice(); x.went[orig] = true; }, null); draw(); } }),
            h('button', { class: 'btn sm light', type: 'button', text: '모임이 없었어요', onclick: function () { commit(function () { var x = byId(id); delete x.came[orig]; x.went[orig] = false; }, '모임이 없었던 것으로 적었어요'); draw(); } })));
          var ab = C.absent(it).filter(function (a) { var st = S.doc.people[a.name]; return !(st && (st.hide || st.mute)); });
          if (ab.length) box.appendChild(h('p', { style: 'margin-top:12px', text: ab.map(function (a) { return a.name + ' 님이 ' + a.miss + '번 내리 안 보였어요.'; }).join(' ') }));
        } else {
          box.appendChild(h('h3', { text: '다녀왔나요?' }));
          box.appendChild(h('div', { class: 'btns' },
            yesB = h('button', { class: 'btn sm ' + (went === true ? '' : 'light'), type: 'button', 'aria-pressed': String(went === true), text: '다녀왔어요', onclick: function () { commit(function () { var x = byId(id); if (x.went[orig] === true) delete x.went[orig]; else x.went[orig] = true; }, null); draw(); } }),
            h('button', { class: 'btn sm ' + (went === false ? '' : 'light'), type: 'button', 'aria-pressed': String(went === false), text: '못 갔어요', onclick: function () { commit(function () { var x = byId(id); if (x.went[orig] === false) delete x.went[orig]; else x.went[orig] = false; }, null); draw(); } })));
        }
        b.appendChild(box);
        if (went !== false) { // 다녀온 날에 남기는 한 줄. 한 해가 지나면 '올해'에 모인다
          var gi = h('textarea', { class: 'ta got', rows: 2, maxlength: 300, 'aria-label': '남은 한 줄', placeholder: { book: '책에서, 이야기에서 남은 것', run: '오늘 얼마나, 어땠는지', study: '새로 알게 된 것' }[it.type] || '기억하고 싶은 것' });
          var kept = h('em', { class: 'kept-w', role: 'status' });
          gi.value = it.got[orig] || '';
          gi.addEventListener('change', function () { var v = gi.value.trim().slice(0, 300); if (v === (it.got[orig] || '')) return; commit(function () { var x = byId(id); if (v) { x.got[orig] = v; if (!(x.host && x.with.length)) x.went[orig] = true; } else delete x.got[orig]; }, null); kept.textContent = v ? o.date.slice(0, 4) + '년에 모아 두었어요' : ''; if (v && yesB) { yesB.classList.remove('light'); yesB.setAttribute('aria-pressed', 'true'); } }); // 창을 다시 그리면 이어서 누른 단추가 사라지고, 알림을 띄우면 단추를 덮는다
          b.appendChild(h('label', { class: 'f got-f' }, h('span', null, '기억에 남은 한 줄', kept), gi));
        }
        if (memoF) b.appendChild(memoF);
      }
      var ask = h('div', { class: 'box', hidden: true });
      b.appendChild(ask);
      add(b, googleBtn(it, sh, draw));
      b.appendChild(h('div', { class: 'textbtns' },
        h('button', { type: 'button', text: '고치기', onclick: function () {
          if (!rep) return openEdit(it, function (n) { commit(function () { saveOver(id, n); }, '고쳤어요'); closeAll(); });
          scopeAsk(ask, '반복하는 모임이에요. 어디까지 고칠까요?', function () {
            var one = C.clone(it); one.id = C.uid('meet'); one.repeat = 'none'; one.date = o.date; one.time = o.time; one.end = C.endAt(it, o.time); one.place = o.place; one.until = null; one.skips = []; one.moves = {};
            ['went', 'came', 'notes', 'got'].forEach(function (k) { var v = it[k] && it[k][orig]; one[k] = {}; if (v !== undefined) one[k][o.date] = v; });
            openEdit(one, function (n) { commit(function (doc) { var x = byId(id); if (x.skips.indexOf(orig) < 0) x.skips.push(orig); delete x.moves[orig]; doc.items.push(n); }, '이번 것만 고쳤어요'); closeAll(); }, 'one:' + id + orig);
          }, function () {
            if (orig === it.date) return openEdit(it, function (n) { commit(function () { saveOver(id, n); }, '고쳤어요'); closeAll(); });
            var next = C.clone(it); next.id = C.uid('meet'); next.date = orig; next.skips = it.skips.filter(function (d) { return d >= orig; }); next.moves = {}; next.went = {}; next.came = {}; next.notes = {}; next.got = {};
            ['moves', 'went', 'came', 'notes', 'got'].forEach(function (k) { Object.keys(it[k] || {}).forEach(function (d) { if (d >= orig) next[k][d] = it[k][d]; }); });
            openEdit(next, function (n) { commit(function (doc) { byId(id).until = C.addDays(orig, -1); doc.items.push(n); }, '앞으로의 모임을 모두 고쳤어요'); closeAll(); }, 'next:' + id + orig);
          });
        } }),
        h('button', { type: 'button', text: '파일로 받기', onclick: function () { saveFile(safeName(it.title) + '.ics', C.ics([it]), 'text/calendar', coarse); } }),
        h('button', { class: 'red', type: 'button', text: '지우기', onclick: function () {
          if (!rep) { commit(function (doc) { removeItem(doc, id); }, it.title + ' 지웠어요'); return closeAll(); }
          scopeAsk(ask, '반복하는 모임이에요. 어디까지 지울까요?', function () { commit(function () { var x = byId(id); if (x.skips.indexOf(orig) < 0) x.skips.push(orig); }, '이번 것만 지웠어요'); closeAll(); },
            function () { commit(function (doc) { if (orig <= it.date) removeItem(doc, id); else byId(id).until = C.addDays(orig, -1); }, '앞으로의 모임을 모두 지웠어요'); closeAll(); });
        } })));
    }
    draw();
  }
  function addH(t, n) { var hh = Math.min(23, +t.slice(0, 2) + n); return C.pad2(hh) + (hh === 23 && +t.slice(0, 2) + n > 23 ? ':59' : t.slice(2)); }
  function safeName(s) { return (s || '한장달력').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 30); }

  // ───────────────────────── 자세히 보기: 구독
  function firstUrl(s) { var m = /https?:\/\/[^\s<>"']+/i.exec(s || ''); if (!m) return null; try { var u = new URL(m[0]); return /^https?:$/.test(u.protocol) ? u.href : null; } catch (e) { return null; } }
  function openSub(id) {
    var it = byId(id); if (!it) return;
    var sh = openSheet('구독');
    function draw() {
      it = byId(id); if (!it) { sh.close(); return; }
      var b = clear(sh.body), now = nowDate(), m = C.ym(now), act = C.active(it, now), nx = act ? C.nextOf(it, now) : null, un = C.unused(it), year = C.money(C.yearCost(it), it.currency), url = firstUrl(it.memo);
      b.appendChild(h('div', { class: 'dt-head' }, badge(it, 'pay'), h('div', null, h('div', { class: 'dt-title', text: it.title }),
        h('div', { class: 'dt-when num', text: C.money(C.priceOn(it, nx ? nx.date : now), it.currency) + '\u00a0· ' + C.repeatText(it) }))));
      // 가장 큰 한 줄: 이대로 두면 한 해에 얼마인지
      var lead = h('div', { class: 'lead' + (act && un >= 2 ? ' warn' : '') });
      if (!act) add(lead, [h('div', { class: 'lead-k', text: shortDate(it.cancelled) + '에 끊었어요' }), h('div', { class: 'lead-n num', text: '한 해 ' + year + ' 아낌' })]);
      else add(lead, [h('div', { class: 'lead-k', text: un >= 2 ? C.monthsWord(un) + '째 안 썼어요. 그대로 두면' : it.repeat === 'yearly' ? '한 달로 치면 ' + C.money(Math.round(it.amount / 12 * (it.currency === 'USD' ? 100 : 1)) / (it.currency === 'USD' ? 100 : 1), it.currency) : '이대로 쓰면' }),
        h('div', { class: 'lead-n num', text: '1년에 ' + year }),
        nx ? h('div', { class: 'lead-s num', text: '다음 결제 ' + shortDate(nx.date) + '\u00a0· ' + nb(C.dayWord(now, nx.date)) + (nx.free ? '\u00a0· 무료 체험 중' : '') }) : null]);
      b.appendChild(lead);
      if (act && it.raise && it.raise.from > now) b.appendChild(h('p', { class: 'hint', text: shortDate(it.raise.from) + '부터 ' + C.ro(C.money(it.amount, it.currency)) + ' 바뀌어요.' }));
      if (act && it.trialEnds && it.trialEnds >= now) b.appendChild(h('p', { class: 'hint', text: '무료 체험은 ' + shortDate(it.trialEnds) + '에 끝나요.' }));
      if (it.memo && it.memo !== url) b.appendChild(h('p', { class: 'hint', style: 'color:var(--ink2)', text: it.memo }));
      if (act) {
        var ans = it.used[m];
        function mark(v) { return function () { commit(function () { var x = byId(id); if (x.used[m] === v) delete x.used[m]; else x.used[m] = v; }, null); draw(); }; }
        b.appendChild(h('div', { class: 'ask' }, h('h3', { text: usedWord() + '에 썼어요?' }), h('div', { class: 'btns' },
          h('button', { class: 'btn sm light', type: 'button', 'aria-pressed': String(ans === true), text: '썼어요', onclick: mark(true) }),
          h('button', { class: 'btn sm light', type: 'button', 'aria-pressed': String(ans === false), text: '안 썼어요', onclick: mark(false) }))));
        var ks = Object.keys(it.used).sort().slice(-6);
        if (ks.length) { var dots = h('div', { class: 'dots' }); ks.forEach(function (k) { dots.appendChild(h('span', { class: it.used[k] ? 'yes' : 'no', text: (+k.slice(5)) + '월 ' + (it.used[k] ? '씀' : '안 씀') })); }); b.appendChild(dots); }
        var acts = h('div', { class: 'acts' });
        if (url && un >= 2) acts.appendChild(h('a', { class: 'btn sm', href: url, target: '_blank', rel: 'noopener noreferrer', style: 'text-decoration:none', text: '끊으러 가기' }));
        acts.appendChild(h('button', { class: 'btn sm ' + (un >= 2 && !url ? '' : 'light'), type: 'button', text: '끊었어요', onclick: function () { commit(function () { byId(id).cancelled = nowDate(); }, it.title + ' 끊었어요. 1년이면 ' + year + '을 아껴요.'); closeAll(); } }));
        b.appendChild(acts);
      } else b.appendChild(h('div', { class: 'acts' }, h('button', { class: 'btn sm light', type: 'button', text: '다시 쓰고 있어요', onclick: function () { commit(function () { byId(id).cancelled = null; }, '다시 쓰는 것으로 바꿨어요'); draw(); } })));
      add(b, googleBtn(it, sh, draw));
      b.appendChild(h('div', { class: 'textbtns' },
        h('button', { type: 'button', text: '고치기', onclick: function () { openEdit(it, function (n) { if (n.raise && n.amount !== it.amount) delete n.raise; commit(function () { saveOver(id, n); }, '고쳤어요'); closeAll(); }); } }),
        h('button', { type: 'button', text: '파일로 받기', onclick: function () { saveFile(safeName(it.title) + '.ics', C.ics([it]), 'text/calendar', coarse); } }),
        h('button', { class: 'red', type: 'button', text: '지우기', onclick: function () { commit(function (doc) { removeItem(doc, id); }, it.title + ' 지웠어요'); closeAll(); } })));
    }
    draw();
  }

  // ───────────────────────── 하루
  function openDay(date) {
    var list = C.range(S.doc, date, date);
    if (!list.length) return openAdd({ date: date });
    if (list.length === 1) return list[0].kind === 'meet' ? openMeet(list[0].item.id, list[0].orig) : openSub(list[0].item.id);
    var sh = openSheet(C.korD(date)), card = h('div', { class: 'card' });
    list.forEach(function (o) { card.appendChild(rowFor(o, nowDate(), true)); });
    sh.body.appendChild(card);
    sh.body.appendChild(h('div', { class: 'acts' }, h('button', { class: 'btn sm light', type: 'button', text: '이 날에 더 넣기', onclick: function () { closeAll(); openAdd({ date: date }); } })));
  }

  // ───────────────────────── 옮기기, 따로 저장
  function backupName() { return '한장달력-' + nowDate() + '.json'; }
  function markBackup() { S.prefs.backupAt = nowDate(); S.prefs.changes = 0; savePrefs(); renderNotices(); }
  function drawQR(m) {
    var q = 4, n = m.length, px = 3, cv = h('canvas', { class: 'qr', width: (n + q * 2) * px, height: (n + q * 2) * px, role: 'img', 'aria-label': '다른 기기에서 비추는 그림' }), g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#000';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (m[r][c]) g.fillRect((c + q) * px, (r + q) * px, px, px);
    return cv;
  }
  function openMove(from) { // 설정에서 열었으면 그 창 안에서 바꾼다
    var sh = openSheet('백업과 기기 옮기기', { from: from }), b = sh.body, own = mineDoc(), json = JSON.stringify(own, null, 1);
    add(b, h('div', { class: 'set' }, h('h3', { text: '파일로 따로 저장' }), h('p', { text: '적은 내용은 이 기기의 브라우저에만 있어요. 브라우저 기록을 지우거나 기기를 바꾸면 사라지니, 가끔 파일로 저장해 두세요.' + (S.prefs.backupAt ? ' 마지막으로 저장한 날은 ' + shortDate(S.prefs.backupAt) + '이에요.' : '') }),
      h('div', { class: 'btns' },
        h('button', { class: 'btn sm', type: 'button', text: coarse ? '파일로 보내기' : '파일로 저장', onclick: function () { saveFile(backupName(), json, 'application/json', coarse); markBackup(); } }),
        h('button', { class: 'btn sm light', type: 'button', text: '글로 복사', onclick: function () { copy(json, '복사했어요. 메모장이나 나에게 보내기에 붙여 두세요.', '저장할 내용'); markBackup(); } }))));
    var mv = h('div', { class: 'set' }, h('h3', { text: '다른 기기로 옮기기' }));
    if (!canLink) add(mv, h('p', { text: '지금은 내려받은 파일로 열어 두어서 주소로는 옮길 수 없어요. 위에서 파일로 저장한 뒤, 다른 기기의 한장달력에서 ‘불러오기’를 누르세요.' }));
    else if (!own.items.length) add(mv, h('p', { text: '옮길 내용이 아직 없어요.' }));
    else {
      var holder = h('div', null, h('p', { text: '주소를 만들고 있어요.' })); mv.appendChild(holder);
      C.pack(C.slim(own)).then(function (s) {
        var url = location.origin + location.pathname + '#d=' + s, m = url.length <= 1700 ? C.qr(url, 32) : null;
        clear(holder);
        if (m) add(holder, [h('p', { text: '다른 기기의 카메라로 이 그림을 비추면 같은 달력이 열려요. 내용은 주소 안에만 담겨 있고 어디에도 올라가지 않아요.' }), drawQR(m)]);
        else add(holder, h('p', { text: '내용이 많아 그림으로는 담지 못했어요. 아래 주소를 복사해서 나에게 보내 두고, 다른 기기에서 열어 주세요.' }));
        var row = h('div', { class: 'btns' }, h('button', { class: 'btn sm light', type: 'button', text: '주소 복사', onclick: function () { copy(url, '주소를 복사했어요', '옮길 주소'); } }));
        if (navigator.share) row.appendChild(h('button', { class: 'btn sm light', type: 'button', text: '나에게 보내기', onclick: function () { navigator.share({ title: '한장달력', url: url }).catch(function () {}); } }));
        holder.appendChild(row);
        holder.appendChild(h('p', { class: 'hint', text: '이 주소를 아는 사람은 누구나 내용을 볼 수 있어요. 나에게만 보내세요.' }));
      }, function () { clear(holder); add(holder, h('p', { text: '주소를 만들지 못했어요. 파일로 옮겨 주세요.' })); });
    }
    b.appendChild(mv);
    add(b, h('div', { class: 'set' }, h('h3', { text: '불러오기' }), h('p', { text: '저장해 둔 파일이나 Claude가 준 답을 넣어요.' }), h('button', { class: 'btn sm light', type: 'button', text: '불러오기', onclick: function () { openAdd({ from: sh }, 'import'); } })));
  }
  function incoming() { // 주소에 담겨 온 달력이나 모임
    var tm = /^#t=(.+)$/.exec(location.hash || '');
    if (tm) { // Claude나 ChatGPT가 만들어 준 링크. 넣기 전에 늘 보여 준다
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      var got = C.readLink(tm[1]); if (!got) { toast('링크에 담긴 일정을 읽지 못했어요. 답을 복사해 ‘넣기’에 붙여 주세요.'); return; }
      closeAll();
      var s2 = openAdd({ text: JSON.stringify(got.doc), hideText: true, noReplace: true }, 'import'); s2.title.textContent = 'AI가 정리한 일정';
      var t2 = s2.body.querySelector('.ta'); if (t2) { t2.hidden = true; var b2 = s2.body.querySelector('.textbtns'); if (b2) b2.hidden = true; }
      if (got.bad) s2.body.insertBefore(h('div', { class: 'box warn' }, h('p', { text: got.bad + '개는 날짜나 금액이 맞지 않아 뺐어요. AI의 답과 견주어 보세요.' })), s2.body.firstChild);
      return;
    }
    var m = /^#([da])=(.+)$/.exec(location.hash || ''); if (!m) return;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    C.unpack(m[2]).then(function (obj) {
      var r = C.readDoc(obj); if (!r || !r.doc.items.length) throw new Error('empty');
      var sh = openAdd({ text: JSON.stringify(obj), hideText: true, noReplace: m[1] === 'a' }, 'import');
      sh.title.textContent = m[1] === 'a' ? '받은 모임' : '옮겨 온 달력';
      var ta = sh.body.querySelector('.ta'); if (ta) { ta.hidden = true; var tb = sh.body.querySelector('.textbtns'); if (tb) tb.hidden = true; }
    }).catch(function () { toast('주소에 담긴 내용을 읽지 못했어요'); });
  }

  // ───────────────────────── 한 해 돌아보기
  function openYear(y) {
    var sh = openSheet(y + '년');
    function draw() {
      var now = nowDate(), b = clear(sh.body), yb = C.yearBook(S.doc, y, now), wish = S.doc.wish || [];
      b.appendChild(h('div', { class: 'yr-top' }, h('div', { class: 'yr-big num' }, h('b', { text: String(yb.went) }), '번'), h('p', { text: yb.clubs.length > 1 ? '모임 ' + yb.clubs.length + '곳에 나갔어요' : yb.clubs.length ? yb.clubs[0].title + '에 나갔어요' : '아직 다녀온 기록이 없어요' })));
      if (yb.clubs.length) {
        var card = h('div', { class: 'card' }), top = yb.clubs[0].went;
        yb.clubs.forEach(function (c) {
          var pu = C.passUse(S.doc, c.item, now), bar = h('i', { class: 'yr-bar' }); bar.style.width = Math.max(8, Math.round(c.went / top * 100)) + '%'; bar.style.background = deepOf(c.item);
          card.appendChild(h('div', { class: 'row yr-row' }, badge(c.item, 'meet'), h('span', { class: 'row-main' }, h('span', { class: 'row-t', text: c.title }), bar, pu && pu.went ? h('span', { class: 'row-s num', text: '이번 멤버십은 한 번에 ' + C.won(pu.per) }) : null), h('span', { class: 'row-r num', text: c.went + '번' })));
        });
        b.appendChild(card);
      }
      if (yb.cut && yb.saved) b.appendChild(h('p', { class: 'hint', text: '안 쓰는 구독 ' + yb.cut + '개를 끊어서 1년에 ' + C.won(yb.saved) + '을 아끼게 됐어요.' }));
      if (yb.lines.length) {
        b.appendChild(h('h3', { class: 'yr-h', text: '기억에 남은 한 줄' }));
        yb.lines.forEach(function (l) { b.appendChild(h('button', { class: 'yr-line', type: 'button', onclick: function () { closeAll(); openMeet(l.id, l.orig); } }, h('span', { class: 'yr-t', text: l.text }), h('span', { class: 'yr-m', text: shortDate(l.date) + '\u00a0· ' + l.title + (l.note ? '\u00a0· ' + l.note : '') }))); });
      }
      // 다음 해에 해 보고 싶은 것
      b.appendChild(h('h3', { class: 'yr-h', text: (y + 1) + '년에 해 보고 싶은 것' }));
      if (wish.length) { var ws = h('div', { class: 'card wish' }); wish.forEach(function (w) {
        ws.appendChild(h('div', { class: 'row' }, h('span', { class: 'row-main' }, h('span', { class: 'row-t wrap', text: w })),
          h('button', { class: 'btn sm light', type: 'button', text: '모임으로 넣기', onclick: function () { closeAll(); openAdd({ kind: 'meet', title: w }); } }),
          h('button', { class: 'slip-x', type: 'button', 'aria-label': w + ' 지우기', onclick: function () { commit(function (doc) { doc.wish = (doc.wish || []).filter(function (x) { return x !== w; }); if (!doc.wish.length) delete doc.wish; }, null, true); draw(); } }, icon('x'))));
      }); b.appendChild(ws); }
      var wi = h('input', { class: 'in', type: 'text', maxlength: 80, placeholder: '예) 클라이밍 배우기', enterkeyhint: 'done', 'aria-label': '해 보고 싶은 것' });
      function put() { var v = wi.value.trim(); if (!v) { wi.focus(); return; } commit(function (doc) { doc.wish = (doc.wish || []).filter(function (x) { return x !== v; }).concat(v).slice(-30); }, null, true); draw(); }
      wi.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); put(); } });
      b.appendChild(h('div', { class: 'wish-in' }, wi, h('button', { class: 'btn sm', type: 'button', text: '적기', onclick: put })));
      b.appendChild(h('button', { class: 'btn plan', type: 'button', onclick: function () { if (wi.value.trim()) put(); closeAll(); openClaude('plan'); } }, badge({ kind: 'sub', title: 'claude' }, 'pay'), (y + 1) + '년 계획 같이 세우기'));
    }
    draw();
  }

  // ───────────────────────── 구글 캘린더와 Claude로 이어 쓰기
  function sendable() { var now = nowDate(); return S.doc.items.filter(function (it) { return isEx(it) ? false : it.kind === 'sub' ? C.active(it, now) : C.gcalPlan(it, now).events.length > 0; }); }
  // 보낸 것마다 따로 적어 둔다. 한 모임에서 되풀이 하나와 옮긴 날 하나가 갈 수 있다
  var GUESS = /^끝나는 시간을 몰라서/; // 여러 모임에 똑같이 붙는 안내
  function wasSent(it) { return Object.keys(S.prefs.gcal || {}).some(function (k) { return k === it.id || k.indexOf(it.id + '-') === 0 && /^-(\d{4}-\d\d-\d\d|new|trial)$/.test(k.slice(it.id.length)); }); }
  function gbox() { return S.prefs.gcal || (S.prefs.gcal = {}); }
  function toGoogle(it, e) {
    window.open(e.link, '_blank', 'noopener');
    C.gcalSent(it, e, nowDate(), gbox()); savePrefs();
  }
  function tellBox(it, p, list, redraw) {
    var now = nowDate(), out = C.gcalTell(it, p, now, gbox()).filter(function (t) { return !list || !GUESS.test(t); }).map(function (t) { return h('p', { class: 'hint gtell', text: t }); }), c = C.gcalCheck(it, p, now, gbox());
    if (!wasSent(it)) return out;
    C.gcalTold(it, now, gbox()); savePrefs(); // 지우라고 알린 날을 적어 둔다
    if (c.del.length || c.cut.some(function (x) { return !x.yet; })) out.push(h('button', { class: 'btn sm light', type: 'button', text: '구글에서 지웠어요', onclick: function () { C.gcalTold(it, nowDate(), gbox(), true); savePrefs(); redraw(); } }));
    return out;
  }
  function googleBtn(it, sh, redraw) {
    var p = C.gcalPlan(it, nowDate()), n = p.events.length;
    if (!n) return tellBox(it, p, true, redraw);
    return [h('div', { class: 'acts send' }, h('button', { class: 'btn' + (it.kind === 'sub' || isPast(occOf(it, it.date)) && it.repeat === 'none' ? ' light' : ''), type: 'button', onclick: function () { if (n > 1) openGoogle(it, sh); else { toGoogle(it, p.events[0]); redraw(); } } }, icon('cal', 2.2), '구글 캘린더로 보내기'))].concat(n > 1 ? [h('p', { class: 'hint gtell', text: '구글에는 ' + n + '개로 나눠 보내요. 누르면 하나씩 볼 수 있어요.' })] : tellBox(it, p, false, redraw));
  }
  function evLine(it, e) { // 구글로 가는 일정 하나를 말로
    var d = shortDate(e.date), t = e.time ? ' ' + C.korT(e.time) : '';
    if (e.sort === 'trial') return d + ' 하루';
    if (e.sort === 'old') return d + (e.rrule ? '부터 요금이 바뀌기 전까지' : ' 한 번, 요금이 바뀌기 전');
    if (e.sort === 'moved') return [d + t + ' 한 번', shortDate(e.orig) + '에서 옮긴 날이에요'];
    if (e.sort === 'changed') return [d + t + ' 한 번', '이날만 ' + [e.time !== it.time ? '시간' : '', e.place !== it.place ? '장소' : ''].filter(Boolean).join('과 ') + (e.place !== it.place ? '가' : '이') + ' 달라요'];
    return e.rrule ? [C.repeatText(it) + t, d + '부터' + (it.until ? ' ' + shortDate(it.until) + '까지' : '')] : d + t + ' 한 번';
  }
  function googlePrompt() {
    return '제 구글 캘린더에 아래 모임과 구독 결제일을 넣어 주세요.\n\n- 설명에 "한장달력"과 같은 번호(note 끝에 적힌 것)가 이미 적힌 일정이 있으면 새로 만들지 말고 그 일정을 고쳐 주세요.\n- rrule이 있으면 반복 일정으로 만들고, time이 없으면 하루 종일 일정으로 만들어 주세요. 시간대는 Asia/Seoul입니다.\n- skips가 있으면 반복에서 그날만 빼 주세요. guess가 true이면 끝나는 시간을 몰라서 2시간으로 적은 것입니다.\n- note는 설명 칸에 그대로 넣어 주세요. 다른 일정은 건드리지 마세요.\n- 넣기 전에 무엇을 새로 만들고 고칠지 먼저 보여 주세요.\n\n```json\n' + JSON.stringify([].concat.apply([], sendable().map(function (it) { var p = C.gcalPlan(it, nowDate()); return p.events.map(function (e) { var o = {}; ['title', 'date', 'time', 'endDate', 'endTime', 'guess', 'rrule', 'place', 'note'].forEach(function (k) { if (e[k]) o[k] = e[k]; }); if (e.rrule && p.gaps.length) o.skips = p.gaps; return o; }); })), null, 1) + '\n```';
  }
  var SHAPE = '{"v":1,"items":[\n{"id":"m-dokseo","kind":"meet","title":"독서모임","type":"book","date":"2027-01-09","time":"15:00","end":"18:00","place":"강남","repeat":"monthlyNth","prep":"책 읽기","fee":null},\n{"id":"s-video","kind":"sub","title":"넷플릭스","amount":17000,"currency":"KRW","date":"2027-01-05","repeat":"monthly","trialEnds":null}\n]}\n\ntype: book 독서, run 운동, study 공부, meal 밥, talk 이야기 모임, etc 그 밖\n모임의 repeat: none, weekly, biweekly, monthlyDate 같은 날짜, monthlyNth 같은 째 주 같은 요일, monthlyLast 마지막 주 같은 요일\n구독의 repeat: monthly, yearly';
  function bringPrompt() {
    return '제 구글 캘린더에서 앞으로 석 달 일정을 보고, 한장달력에 넣을 것만 골라 주세요.\n\n- 고를 것: 독서모임, 운동 모임, 스터디, 동호회처럼 반복하는 모임과 구독 결제일.\n- 뺄 것: 회사 회의, 병원, 개인 약속, 설명에 "한장달력"이 적힌 일정.\n- 모르는 금액이나 시간은 지어내지 말고 저에게 물어봐 주세요.\n- 아래 모양의 JSON을 코드 칸 하나에 담아 주세요. 제가 한장달력의 ‘넣기’에 붙여 넣겠습니다.\n\n' + SHAPE;
  }
  function openGoogle(only, from) {
    var sh = openSheet('구글 캘린더', from ? { from: from } : {});
    function draw() {
      var b = clear(sh.body), list = only ? [byId(only.id)].filter(Boolean) : sendable(), card = h('div', { class: 'card' });
      if (S.doc.example && !list.length) { b.appendChild(h('div', { class: 'empty', text: '지금은 예시라서 보낼 것이 없어요. 내 구독이나 모임을 먼저 넣어 주세요.' }, h('button', { class: 'btn sm', type: 'button', text: '내 것 넣기', onclick: function () { closeAll(); openAdd(); } }))); }
      else if (!list.length) b.appendChild(h('div', { class: 'empty', text: '아직 보낼 것이 없어요.' }));
      else {
        b.appendChild(h('p', { class: 'hint', style: 'margin:0 0 6px', text: '누르면 내용이 채워진 구글 화면이 열려요. 거기서 저장하면 끝이에요.' }));
        var gs = list.map(function (it) { return C.gcalTell(it, C.gcalPlan(it, nowDate()), nowDate()).filter(function (t) { return GUESS.test(t); })[0]; }).filter(Boolean)[0];
        if (gs) b.appendChild(h('p', { class: 'hint', style: 'margin:0 0 10px', text: '끝나는 시간이 없는 모임은 2시간짜리로 보내요. 구글에서 고칠 수 있어요.' }));
        list.forEach(function (it) {
          var p = C.gcalPlan(it, nowDate()), set = h('div', { class: 'gset' }), tell = tellBox(it, p, true, draw), rows = C.gcalCheck(it, p, nowDate(), gbox()).rows;
          p.events.forEach(function (e) {
            var st = rows[e.id], same = st === 'same', old = st === 'stale';
            set.appendChild(h('button', { class: 'row', type: 'button', onclick: function () { toGoogle(it, e); draw(); } }, badge(it, it.kind === 'sub' ? 'pay' : 'meet'),
              h('span', { class: 'row-main' }, h('span', { class: 'row-t', text: e.title }), [].concat(evLine(it, e)).map(function (l) { return h('span', { class: 'row-s wrap', text: l }); }), old ? h('span', { class: 'row-s wrap warn', text: '그 뒤에 바뀌었어요. 구글에 있던 것은 지우고 다시 보내 주세요' }) : null),
              h('span', { class: 'row-r' }, h('span', { class: same ? 'chip ok' : 'pill', text: same ? '열어 봄' : old ? '다시 보내기' : '보내기' }))));
          });
          if (tell.length) set.appendChild(h('div', { class: 'gnote' }, tell)); card.appendChild(set);
        });
        b.appendChild(card);
        if (only) return;
        var gone = S.doc.items.filter(function (it) { return !isEx(it) && it.kind === 'sub' && it.cancelled && wasSent(it) && list.indexOf(it) < 0; });
        if (gone.length) b.appendChild(h('p', { class: 'hint', text: '끊은 구독은 구글에서도 지워 주세요: ' + gone.map(function (it) { return it.title; }).join(', ') }));
        b.appendChild(h('div', { class: 'box' }, h('h3', { text: '한꺼번에 보내기' }), h('p', { text: 'Claude에 구글 캘린더를 연결해 두었다면, 복사한 글을 붙이기만 하면 돼요.' }),
          h('button', { class: 'btn sm', type: 'button', text: 'Claude에게 보낼 글 복사', onclick: function () { copy(googlePrompt(), '복사했어요. Claude 대화창에 붙여 넣으세요.', 'Claude에게 보낼 글'); } }),
          h('button', { class: 'btn sm light', style: 'margin-top:8px', type: 'button', text: '파일로 받기 (컴퓨터에서)', onclick: function () { saveFile('한장달력.ics', C.ics(list), 'text/calendar', false); } }),
          h('p', { class: 'hint', text: '파일은 컴퓨터에서 구글 캘린더 설정의 ‘가져오기’로 넣어요.' })));
      }
      b.appendChild(h('div', { class: 'box' }, h('h3', { text: '구글에서 가져오기' }), h('p', { text: '구글 캘린더에 이미 적어 둔 모임을 Claude가 골라 줘요.' }),
        h('button', { class: 'btn sm light', type: 'button', text: '가져올 때 쓸 글 복사', onclick: function () { copy(bringPrompt(), '복사했어요. Claude의 답을 ‘넣기’에 붙여 넣으세요.', '가져올 때 쓸 글'); } })));
    }
    draw();
  }
  var AIS = { claude: { name: 'Claude', to: 'Claude로', url: 'https://claude.ai/new' }, gpt: { name: 'ChatGPT', to: 'ChatGPT로', url: 'https://chatgpt.com/' } };
  var HOME = 'https://woocheol33.github.io/hanjang-calendar/', PREFILL = 7500; // 주소가 이보다 길면 중간에 잘릴 수 있어 복사만 한다
  function linkRule() {
    return '새로 넣을 모임이나 구독이 있으면 답 끝에 누를 수 있는 링크 하나를 [한장달력에 넣기](주소) 모양으로 주세요. 주소는 아래 규칙대로 만들어 주세요.\n' +
      (canLink ? location.origin + location.pathname : HOME) + '#t= 뒤에 한 건씩 적고, 여러 건은 ; 로 잇습니다. 칸은 ~ 로 나누고, 빈칸은 _ 로, 괄호는 빼고 적습니다. 모르는 칸은 비워 둡니다.\n' +
      '모임: meet~이름~2027-01-09~15:00~장소~반복 (반복은 none, weekly, biweekly, monthlyDate 매달 같은 날짜, monthlyNth 매달 같은 째 주 같은 요일, monthlyLast 매달 마지막 주)\n' +
      '구독: sub~이름~2027-01-05~17000~monthly (매년이면 yearly, 달러면 20USD)\n' +
      '날짜나 금액을 모르면 지어내지 말고 저에게 먼저 물어봐 주세요.';
  }
  function brief4ai(doc, full) { // 사람이 읽는 말로 짧게 줄인 내 달력
    var now = nowDate(), out = [], y = +now.slice(0, 4), yb = C.yearBook(doc, y, now);
    doc.items.forEach(function (it) {
      if (it.kind === 'sub') { if (C.active(it, now)) { var un = C.unused(it); out.push('- 구독 ' + it.title + ', ' + C.money(it.amount, it.currency) + ', ' + C.repeatText(it) + (un ? ', ' + C.monthsWord(un) + '째 안 씀' : '')); } return; }
      var nx = C.nextOf(it, now), pu = C.passUse(doc, it, now); if (!nx && !full) return;
      out.push('- 모임 ' + it.title + (nx ? ', 다음 ' + nx.date + (nx.time ? ' ' + nx.time : '') : ', 끝남') + (it.repeat !== 'none' ? ', ' + C.repeatText(it) : '') + (it.place ? ', ' + it.place : '') + (it.prep ? ', 준비 ' + it.prep : '') + (it.fee ? ', 회비 ' + feeT(it) : '') + (pu ? ', 멤버십 ' + C.won(pu.amount) + ' ' + pu.until + '까지, ' + pu.went + '번 감' : ''));
    });
    if (full) {
      if (yb.went) out.push('', y + '년에 다녀온 것: ' + yb.clubs.map(function (c) { return c.title + ' ' + c.went + '번'; }).join(', '));
      if (yb.lines.length) out.push('남긴 한 줄:', yb.lines.slice(0, 12).map(function (l) { return '- ' + l.date + ' ' + l.title + ': ' + l.text; }).join('\n'));
      if ((doc.wish || []).length) out.push((y + 1) + '년에 해 보고 싶은 것: ' + doc.wish.join(', '));
    }
    return out.join('\n');
  }
  function openClaude(start) {
    var ai = AIS[S.prefs.ai] ? S.prefs.ai : 'claude', topic = '', y = +nowDate().slice(0, 4), mine = mineDoc();
    var sh = openSheet('AI에게 말하기'), b = sh.body;
    var ta = h('textarea', { class: 'ta say', 'aria-label': 'AI에게 할 말', placeholder: '토요일 세 시 강남 독서모임 넣어 줘' }), next = h('p', { class: 'hint', role: 'status', hidden: true });
    var SAY = {
      cut: ['끊을 구독 골라 줘', '제 구독을 보고 끊을 만한 것을 골라 주세요. 안 쓴 달이 많은 것부터 보고, 1년이면 얼마가 나가는지도 알려 주세요.'],
      prep: ['모임 준비 챙겨 줘', '다가오는 모임을 날짜순으로 보고, 준비할 것을 언제까지 하면 좋을지 짧게 정리해 주세요. 서로 겹치는 모임이 있으면 먼저 알려 주세요.'],
      plan: [(y + 1) + '년 계획 세워 줘', '올해 다녀온 모임과 남긴 한 줄을 보고 제가 무엇에 꾸준했는지 짚어 주세요. 그걸 바탕으로 ' + (y + 1) + '년에 이어 갈 것, 줄일 것, 새로 해 볼 것을 하나씩 골라 주세요. 새로 해 볼 것은 제가 다닐 만한 모임이나 커뮤니티의 종류로 말해 주고, 실제 있는 곳의 이름, 날짜, 값은 확인한 것만 적어 주세요. 답하기 전에 한 달에 쓸 수 있는 돈과 시간을 먼저 물어봐 주세요.']
    };
    function textOf() {
      var said = ta.value.trim() || '지금부터 모임 공지나 결제 문자, 캡처를 보내면 한장달력에 넣을 수 있게 바꿔 주세요. 먼저 "공지를 보내 주세요"라고만 답해 주세요.', list = brief4ai(mine, topic === 'plan');
      return said + '\n\n오늘은 ' + C.korD(nowDate()) + '(' + nowDate() + ')입니다.' + (list ? '\n\n제 한장달력\n' + list : '') + '\n\n' + linkRule();
    }
    var ideas = h('div', { class: 'ideas' }, ['cut', 'prep', 'plan'].map(function (k) { return h('button', { class: 'idea', type: 'button', text: SAY[k][0], onclick: function () { var cur = ta.value.trim(), canned = Object.keys(SAY).some(function (x) { return SAY[x][1] === cur; }); topic = k; ta.value = cur && !canned && cur.indexOf(SAY[k][1]) < 0 ? cur + '\n\n' + SAY[k][1] : canned || !cur ? SAY[k][1] : cur; fitTa(ta); see(); } }); }));
    var pick = h('div', { class: 'seg ai-seg', role: 'group', 'aria-label': '어느 AI로 갈까요' }), go = h('div', { class: 'ai-go' });
    function draw() {
      clear(pick); clear(go);
      Object.keys(AIS).forEach(function (k) { pick.appendChild(h('button', { type: 'button', 'aria-pressed': String(ai === k), text: AIS[k].name, onclick: function () { ai = S.prefs.ai = k; savePrefs(); next.hidden = true; draw(); } })); });
      var a = h('a', { class: 'btn go-claude', href: AIS[ai].url, target: '_blank', rel: 'noopener noreferrer', text: AIS[ai].to + ' 가기' });
      a.addEventListener('click', function (e) {
        var t = textOf(), q = AIS[ai].url + '?q=' + encodeURIComponent(t), fits = q.length <= PREFILL, ok = copySync(t);
        if (!fits && !ok) { e.preventDefault(); copy(t, null, AIS[ai].name + '에 보낼 글'); return; }
        a.href = fits ? q : AIS[ai].url;
        next.hidden = false; next.textContent = fits ? '글이 채워진 채로 열려요. 비어 있으면 붙여 넣으세요. ' + (ok ? '이미 복사해 두었어요.' : '') : '글이 길어서 복사해 두었어요. 대화창에 붙여 넣고 보내세요.';
        setTimeout(function () { a.href = AIS[ai].url; }, 500);
      });
      go.appendChild(a);
    }
    var full = h('div', { class: 'ai-full', hidden: true }), seeB = h('button', { class: 'also see', type: 'button', 'aria-expanded': 'false', text: '보낼 글 전체 보기', onclick: function () { full.hidden = !full.hidden; seeB.setAttribute('aria-expanded', String(!full.hidden)); seeB.textContent = full.hidden ? '보낼 글 전체 보기' : '보낼 글 접기'; see(); } });
    function see() { if (!full.hidden) full.textContent = textOf(); }
    ta.addEventListener('input', see);
    draw();
    add(b, [ta, ideas, pick, go, next, h('p', { class: 'hint', text: (mine.items.length ? '적은 말과 내 달력을 간추린 글이 그 AI로 가요. ' : '적은 말만 그 AI로 가요. ') + 'AI가 준 ‘한장달력에 넣기’ 링크를 누르면 여기로 돌아와요.' }), seeB, full,
      h('button', { class: 'also', type: 'button', text: '받은 답을 직접 붙이기', onclick: function () { closeAll(); openAdd({ answer: true }); } })]);
    if (SAY[start]) { topic = start; ta.value = SAY[start][1]; setTimeout(function () { fitTa(ta); }, 0); }
  }

  // ───────────────────────── 설정
  var installEvt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; });
  function openSettings() {
    var sh = openSheet('설정'), b = sh.body;
    function draw() {
      clear(b);
      add(b, h('div', { class: 'set' }, h('h3', { text: '내 기기에만 저장돼요' }), h('p', { text: '가입도 서버도 없어요. 그래서 기기를 바꾸거나 브라우저 기록을 지우기 전에는 따로 저장해 두어야 해요.' }),
        h('button', { class: 'btn sm', type: 'button', text: '백업과 기기 옮기기', onclick: function () { openMove(sh); } })));
      var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
      if (canLink && doc0.querySelector('meta[name="hanjang-pwa"]') && !standalone) {
        var ios = /iPhone|iPad|iPod/.test(navigator.userAgent), box = h('div', { class: 'set' }, h('h3', { text: '홈 화면에 두기' }));
        if (installEvt) add(box, [h('p', { text: '홈 화면에 두면 앱처럼 열리고, 인터넷이 없어도 열려요.' }), h('button', { class: 'btn sm light', type: 'button', text: '홈 화면에 추가', onclick: function () { installEvt.prompt(); installEvt = null; } })]);
        else add(box, h('p', { text: ios ? '사파리 아래쪽의 공유 단추를 누르고 ‘홈 화면에 추가’를 고르세요. 그다음부터는 홈 화면의 한장달력으로 열어 주세요. 홈 화면에서 연 달력은 따로 저장되니, 이미 넣어 둔 것이 있으면 먼저 ‘백업과 기기 옮기기’에서 주소를 복사해 두었다가 거기서 열어 주세요.' : '브라우저 메뉴에서 ‘홈 화면에 추가’나 ‘앱 설치’를 고르면 앱처럼 열리고, 인터넷이 없어도 열려요.' }));
        b.appendChild(box);
      }
      var rate = h('input', { class: 'in num', type: 'text', inputmode: 'numeric', value: S.doc.usdKrw ? String(S.doc.usdKrw) : '', placeholder: '예) 1400', 'aria-label': '1달러가 몇 원인지' });
      rate.addEventListener('change', function () { var v = num(rate.value); commit(function (doc) { doc.usdKrw = v && v > 0 ? v : null; }, v ? '1달러를 ' + Math.round(v).toLocaleString('en-US') + '원으로 셈해요' : '달러는 따로 보여 드려요'); });
      add(b, h('div', { class: 'set' }, h('h3', { text: '달러 구독' }), h('p', { text: '환율을 적으면 원으로 합쳐서 보여 드려요. 비워 두면 달러는 따로 보여요.' }), h('div', { class: 'inline' }, '1달러 =', rate, '원')));
      var ws = S.prefs.weekStart === 0 ? 0 : 1;
      add(b, h('div', { class: 'set' }, h('h3', { text: '한 주의 시작' }), h('div', { class: 'seg', role: 'group', 'aria-label': '한 주의 시작' },
        h('button', { type: 'button', 'aria-pressed': String(ws === 1), text: '월요일', onclick: function () { S.prefs.weekStart = 1; savePrefs(); render(); draw(); } }),
        h('button', { type: 'button', 'aria-pressed': String(ws === 0), text: '일요일', onclick: function () { S.prefs.weekStart = 0; savePrefs(); render(); draw(); } }))));
      add(b, h('div', { class: 'set' }, h('h3', { text: '내보내기' }),
        h('div', { class: 'acts', style: 'margin-top:8px' },
          h('button', { class: 'btn sm light', type: 'button', text: '구글 캘린더로 보내기', onclick: function () { closeAll(); openGoogle(); } }),
          h('button', { class: 'btn sm light', type: 'button', text: '휴대폰 캘린더에 모두 넣기', onclick: function () { var own = mineDoc().items; if (!own.length) return toast('넣을 것이 아직 없어요'); saveFile('한장달력.ics', C.ics(own), 'text/calendar', coarse); } }),
          h('button', { class: 'btn sm light', type: 'button', text: (+S.view.slice(5)) + '월 모임을 글로 복사', onclick: function () { var t = C.monthText(S.doc, S.view); if (!t) return toast('이 달에는 모임이 없어요'); copy(t, '복사했어요', (+S.view.slice(5)) + '월 모임'); } }))));
      var snaps = []; try { snaps = JSON.parse(lsGet(SNAP) || '[]') || []; } catch (e) {}
      var danger = h('div', { class: 'set' }, h('h3', { text: '되돌리기와 비우기' }));
      if (Array.isArray(snaps) && snaps.length) {
        var sb = h('div', { class: 'acts', style: 'margin:8px 0' });
        snaps.forEach(function (sn) { var r = C.readDoc(sn.doc); if (!r) return; dropExample(r.doc); if (!r.doc.items.length) return; sb.appendChild(h('button', { class: 'btn sm light', type: 'button', text: shortDate(sn.day) + ' 아침 모습으로 되돌리기 (' + r.doc.items.length + '개)', onclick: function () { commit(function () { S.doc = r.doc; }, shortDate(sn.day) + ' 모습으로 되돌렸어요'); closeAll(); } })); });
        if (sb.firstChild) danger.appendChild(sb);
      }
      if (S.doc.example) danger.appendChild(h('button', { class: 'btn sm light', type: 'button', style: 'margin-bottom:8px', text: '예시 비우기', onclick: function () { clearExample(); closeAll(); } }));
      var wipe = h('button', { class: 'btn sm danger', type: 'button', text: '모두 비우기', onclick: function () {
        if (wipe.getAttribute('data-sure')) { commit(function () { S.doc = emptyDoc(); }, '모두 비웠어요'); closeAll(); }
        else { wipe.setAttribute('data-sure', '1'); wipe.textContent = '정말 비울까요? 한 번 더 누르면 비워요'; }
      } });
      danger.appendChild(wipe); b.appendChild(danger);
      b.appendChild(h('p', { class: 'foot', text: '한장달력\u00a0· 누구나 가져다 쓰는 열린 소스(MIT)' }));
    }
    draw();
  }
  function dropExample(doc) {
    doc.items = doc.items.filter(function (x) { return !isEx(x); }); delete doc.example;
  }
  function startExample() {
    if (S.prefs.changes || (S.doc.items.length && !S.doc.example)) return;
    S.doc = emptyDoc(); C.mergeItems(S.doc, C.readDoc({ v: 1, items: exampleItems(nowDate()) }).doc.items);
    S.doc.example = true;
  }
  function loadExample() {
    var r = C.readDoc({ v: 1, items: exampleItems(nowDate()) });
    commit(function (doc) { C.mergeItems(doc, r.doc.items); doc.example = true; }, null, true);
  }
  function clearExample() {
    commit(dropExample, '예시를 비웠어요');
  }

  // ───────────────────────── 시작
  function boot() {
    load(); startExample();
    var cur = C.ym(nowDate()), last = S.prefs.lastMonth, turn = false;
    S.view = cur;
    if (last && last < cur) { // 달이 바뀌고 처음 열었을 때: 지난 장을 보여 주고 넘긴 뒤 한 줄로 돌아본다
      S.recapNow = true;
      if (last === C.shiftYM(cur, -1) && S.doc.items.length && !reduced.matches) { S.view = last; turn = true; }
    }
    S.prefs.lastMonth = cur; savePrefs();
    $('btn-set').appendChild(icon('gear', 1.8));
    add($('btn-add'), [icon('plus', 2.8), '넣기']); add($('btn-claude'), [badge({ kind: 'sub', title: 'claude' }, 'pay'), 'AI에게 말하기']); $('btn-claude').addEventListener('click', function () { openClaude(); });
    $('btn-add').addEventListener('click', function () { openAdd(); });
    $('btn-set').addEventListener('click', openSettings);
    $('hero').addEventListener('click', function () { if (!S.doc.items.length) { openAdd(); return; } S.prefs.hero = heroMode() === 'meet' ? 'money' : 'meet'; savePrefs(); heroPrev = ''; renderHero(false); });
    render(); bindDrag();
    if (turn) setTimeout(function () { goMonth(cur); }, 700);
    incoming();
    window.addEventListener('hashchange', incoming);
    var day = nowDate();
    doc0.addEventListener('visibilitychange', function () { if (!doc0.hidden && nowDate() !== day) { day = nowDate(); if (!sheets.length) { S.view = C.ym(day); render(); } } });
    window.addEventListener('storage', function (e) { if (e.key === KEY && e.newValue && !sheets.length) { try { var r = C.readDoc(JSON.parse(e.newValue)); if (r) { S.doc = r.doc; render(); } } catch (err) {} } });
    if (window.visualViewport) { var vv = function () { var v = window.visualViewport, st = doc0.documentElement.style; st.setProperty('--vvh', v.height + 'px'); st.setProperty('--kb', Math.max(0, Math.round(window.innerHeight - v.height - v.offsetTop)) + 'px'); }; window.visualViewport.addEventListener('resize', vv); window.visualViewport.addEventListener('scroll', vv); vv(); }
    doc0.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheets.length) sheets[sheets.length - 1].close(); });
    try { if (navigator.storage && navigator.storage.persist && S.doc.items.length) navigator.storage.persist().catch(function () {}); } catch (e) {}
    if (canLink && doc0.querySelector('meta[name="hanjang-pwa"]') && 'serviceWorker' in navigator) { try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) {} }
  }
  window.__cal = {
    parse: function (text, now) { return C.parse(text, now); },
    parseAll: function (text, now) { return C.parseAll(text, now); },
    occurrences: function (m) { return C.month(S.doc, m).map(function (o) { return { date: o.date, time: o.time, title: o.item.title, kind: o.kind, id: o.item.id, orig: o.orig }; }); },
    goto: function (m) { goMonth(m); },
    clear: function () { S.doc = emptyDoc(); save(); S.view = C.ym(nowDate()); render(); },
    setNow: function (isoStr) { S.fakeNow = isoStr || null; S.view = C.ym(nowDate()); render(); },
    load: function (obj, replace) { var r = C.readDoc(obj); if (!r) return 0; if (replace) S.doc = emptyDoc(); C.mergeItems(S.doc, r.doc.items); Object.assign(S.doc.people, r.doc.people); if (r.doc.usdKrw) S.doc.usdKrw = r.doc.usdKrw; addWish(S.doc, r.doc.wish); save(); render(); return r.doc.items.length; },
    data: function () { return exportDoc(); },
    example: loadExample,
    flipTo: function (p, dir) { if (!flip) startFlip(C.shiftYM(S.view, dir || 1), dir || 1); flip.p = p; flip.f.set(p); },
    flipEnd: function (done) { endFlip(done !== false); },
    core: C
  };
  if (doc0.readyState === 'loading') doc0.addEventListener('DOMContentLoaded', boot); else boot();
})();
