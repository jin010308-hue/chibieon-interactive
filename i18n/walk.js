// NOT LOADED since 12-28: walk.html was replaced by the walk built from the floor plans, which has all six languages inside. Kept for the
// stamps and errands of the walk before it, in case they come back. What follows describes that older build.
// Traditional Chinese and Vietnamese for walk.html, which is a built file with Korean, English, Simplified Chinese and Japanese inside (user
// 12-26; Traditional Chinese replaced Russian 12-28). walk.html reads window.slwMore at six places, and its style has html:lang(zh-Hant)
// beside every html:lang(zh-Hans); a new build needs those places again
// (tests/translation-check.js looks for them). Rooms are keyed by id, stops by their English title.
window.slwMore = (() => {
  'use strict';
  const names = { 'zh-Hant': '繁體中文', vi: 'Tiếng Việt' };
  const ui = {
    'zh-Hant': {
      menu: '設定', full: '全螢幕', home: '返回Chibion', title: 'Seven Luck 漫步', sub: '依據江南COEX店導覽影片打造、可步行遊覽的3D空間', enter: '進入', loading: '載入中',
      fail: '無法開啟3D畫面。請在瀏覽器中開啟硬體加速，然後重新整理頁面。', note: '重新構築的格局，並非實際平面圖', notice: '本頁為概念提案，並非Seven Luck官方服務，格局與實際平面圖不同',
      keys: 'WASD 移動 · Shift 奔跑 · 空白鍵 跳躍 · 拖曳 轉換視角 · 滾輪 縮放', touch: '左側移動 · 右側視角 · 雙指縮放', jump: '跳躍', map: '放大地圖', sound: '聲音',
      jumpTo: '點選去過的房間即可前往。此為重新構築的格局，並非實際平面圖。', locked: '您還沒有去過這個房間，請先步行前往。', stamps: '印章', next: '下一站', here: '就在前方',
      book: '集章冊', got: '已獲得印章', place: '地點介紹', close: '關閉', reset: '重新開始', sure: '再按一次即可清除', done: '導覽完成', doneText: '您已集齊全部12枚印章。',
      bookText: '走進標示的圓環即可獲得印章，順序不限。', quality: '畫質', qAuto: '畫質：自動', qSharp: '畫質：清晰', qFast: '畫質：流暢', extras: '輕鬆任務',
      guide: '指引路線', guiding: '指引中', finished: '已完成', cleared: '任務完成', intro: '已為您準備3個輕鬆任務，點選印章欄即可查看。',
      slow: '此瀏覽器未使用顯示卡，執行可能較慢。Chrome或Edge請在「設定」→「系統」中開啟圖形加速，然後重新啟動瀏覽器。', lang: '語言'
    },
    vi: {
      menu: 'Cài đặt', full: 'Toàn màn hình', home: 'Về với Chibion', title: 'Dạo bước Seven Luck', sub: 'Không gian 3D dựa trên video tham quan chi nhánh Gangnam COEX', enter: 'Vào', loading: 'Đang tải',
      fail: 'Không mở được màn hình 3D. Hãy bật tăng tốc phần cứng của trình duyệt rồi tải lại trang.', note: 'Bố cục dựng lại, không phải sơ đồ thật', notice: 'Đây là bản ý tưởng, không phải dịch vụ chính thức của Seven Luck. Bố cục khác với thực tế',
      keys: 'WASD di chuyển · Shift chạy · Space nhảy · Kéo để nhìn · Cuộn để thu phóng', touch: 'Trái: di chuyển · Phải: nhìn · Hai ngón: thu phóng', jump: 'Nhảy', map: 'Phóng to bản đồ', sound: 'Âm thanh',
      jumpTo: 'Chọn phòng bạn đã đến để tới đó ngay. Bố cục được dựng lại, không phải sơ đồ thật.', locked: 'Bạn chưa đến phòng này. Hãy đi bộ đến đó trước nhé.', stamps: 'Con dấu', next: 'Tiếp theo', here: 'Ngay phía trước',
      book: 'Sổ con dấu', got: 'Đã nhận con dấu', place: 'Giới thiệu nơi này', close: 'Đóng', reset: 'Bắt đầu lại', sure: 'Nhấn lần nữa để xóa', done: 'Hoàn thành chuyến tham quan', doneText: 'Bạn đã sưu tập đủ mười hai con dấu.',
      bookText: 'Bước vào vòng tròn được đánh dấu để nhận con dấu. Theo thứ tự nào cũng được.', quality: 'Chất lượng hình', qAuto: 'Hình: tự động', qSharp: 'Hình: sắc nét', qFast: 'Hình: nhanh', extras: 'Nhiệm vụ nhẹ nhàng',
      guide: 'Chỉ đường', guiding: 'Đang chỉ đường', finished: 'Xong', cleared: 'Hoàn thành nhiệm vụ', intro: 'Có ba nhiệm vụ nhẹ nhàng đang chờ bạn. Nhấn vào ô con dấu để xem.',
      slow: 'Trình duyệt này không dùng card đồ họa nên có thể chạy chậm. Với Chrome hoặc Edge, vào Cài đặt → Hệ thống, bật tăng tốc đồ họa rồi khởi động lại trình duyệt.', lang: 'Ngôn ngữ'
    }
  };
  const ROOMS = {
    exterior: ['賭場外觀', 'Bên ngoài'], lobby: ['入口·​大廳', 'Lối vào · Sảnh'], main_floor: ['主​博彩大廳', 'Sảnh chơi chính'], slot_aisle: ['老虎機區', 'Khu máy slot'],
    electronic: ['電子​賭桌區', 'Khu bàn điện tử'], vip_floor: ['貴賓廳', 'Tầng VIP'], banquet: ['宴會​休息廳', 'Phòng chờ tiệc'], reception: ['接待處', 'Lễ tân'], red_lounge: ['紅色​休息廳', 'Phòng chờ đỏ'],
    geo_floor: ['幾何圖案​大廳', 'Sảnh hoa văn hình học'], private_salon: ['私人沙龍', 'Phòng riêng'], premium: ['高級賭桌', 'Bàn cao cấp'], corridor: ['走廊', 'Hành lang'], private_room: ['私人​電子賭桌室', 'Phòng bàn điện tử riêng']
  };
  const STOPS = {
    'Arrival': [['抵達Seven Luck賭場', '位於COEX旁的黑色石材建築，外牆上點綴著三角形燈飾。請穿越行人穿越道，沿綠色地毯入內。'], ['Đến nơi', 'Tòa nhà đá đen cạnh COEX, lấp lánh những ngọn đèn tam giác. Hãy qua đường và đi theo tấm thảm xanh vào trong.']],
    'The tour begins': [['私人導覽開始', '今天是私人導覽日。左上方的箭頭會指示下一個地點。'], ['Bắt đầu tham quan', 'Hôm nay là ngày tham quan riêng. Mũi tên ở góc trên bên trái sẽ chỉ nơi tiếp theo.']],
    'Main gaming floor': [['主博彩大廳', '這裡是最大的大廳，有拱形天花板和頂部帶發光圓環的立柱。兩側是賭桌區。'], ['Sảnh chơi chính', 'Sảnh lớn nhất, có trần vòm và những cột gắn vòng sáng. Hai bên là các khu bàn chơi.']],
    'Blackjack table': [['21點賭桌', '半圓外側是客人的座位，內側是荷官的位置。角落的螢幕會顯示賭桌資訊。'], ['Bàn blackjack', 'Khách ngồi dọc phía cong, người chia bài đứng phía trong. Màn hình ở góc hiển thị thông tin bàn.']],
    'Slot machine zone': [['老虎機區', '金色頂棚下，老虎機成排而列。不妨在各排之間走一走。'], ['Khu máy slot', 'Những hàng máy nằm dưới mái che vàng. Hãy dạo bước giữa các hàng.']],
    'Jackpot moment': [['大獎場景', '這裡重現了導覽影片中的大獎場景。請抬頭看一看。'], ['Khoảnh khắc jackpot', 'Nơi tái hiện cảnh jackpot trong video tham quan. Hãy ngước nhìn lên một chút.']],
    'Electronic tables': [['電子賭桌區', '這裡整齊排列著個人螢幕和藍色座椅，正前方的大螢幕是標誌。'], ['Khu bàn điện tử', 'Khu vực có các màn hình cá nhân và ghế xanh xếp hàng, hướng về một màn hình lớn.']],
    'VIP floor': [['貴賓廳', '特色是金色漩渦圖案地毯，以及帶有間接照明的橢圓形天花板。'], ['Tầng VIP', 'Nổi bật với thảm xoắn ốc vàng và trần hình bầu dục có đèn hắt sáng.']],
    'Banquet lounge': [['宴會休息廳', '擺放著圓桌的休息空間。請抬頭看看天花板上的金色穹頂。'], ['Phòng chờ tiệc', 'Không gian nghỉ ngơi với những chiếc bàn tròn. Hãy ngước nhìn các mái vòm vàng trên trần.']],
    'Red lounge': [['紅色休息廳', '這裡是拍照打卡點，有環形吊燈和放射狀圖案的紅色地毯。'], ['Phòng chờ đỏ', 'Góc chụp ảnh có đèn chùm hình vòng và thảm đỏ hoa văn tỏa tròn.']],
    'Private salon': [['私人沙龍', '房間以一張大型橢圓形賭桌為中心，四周牆面掛著金色帷幔。'], ['Phòng riêng', 'Căn phòng xoay quanh một chiếc bàn bầu dục lớn, rèm vàng bao quanh tường.']],
    'Private e-table room': [['私人電子賭桌室', '導覽的最後一個房間。請欣賞大理石牆面和層層抬升的白色天花板。'], ['Phòng bàn điện tử riêng', 'Căn phòng cuối của chuyến tham quan. Hãy ngắm tường đá cẩm thạch và trần trắng xếp tầng.']],
    'Reception': [['接待處', '穿過兩個服務台之間的門，即可前往幾何圖案大廳。'], ['Lễ tân', 'Đi qua cửa giữa hai quầy lễ tân là đến sảnh hoa văn hình học.']],
    'Geometric floor': [['幾何圖案大廳', '鋪有藍金兩色碎片圖案地毯的大廳，由此可分別通往沙龍、高級賭桌和走廊。'], ['Sảnh hoa văn hình học', 'Sảnh trải thảm hoa văn mảnh xanh và vàng. Từ đây rẽ sang phòng riêng, bàn cao cấp và hành lang.']],
    'Premium tables': [['高級賭桌', '格子天花板搭配棕色座椅，是一處氛圍沉穩的賭桌區。'], ['Bàn cao cấp', 'Khu bàn trầm lắng với trần ô vuông và ghế nâu.']],
    'Corridor': [['走廊', '兩側是直條紋牆板的通道，盡頭是最後一個房間。'], ['Hành lang', 'Lối đi dọc các tấm ốp tường có rãnh. Căn phòng cuối nằm ở cuối hành lang.']]
  };
  const ERRANDS = {
    clover: { text: [['尋找四葉草', '收集藏在各個房間角落的7片綠色四葉草。'], ['Tìm cỏ bốn lá', 'Hãy gom đủ 7 cây cỏ bốn lá màu xanh ẩn trong các phòng.']] },
    greet: {
      text: [['向員工問好', '走近頭頂有對話泡泡的員工，向其中5位問好。'], ['Chào nhân viên', 'Đến gần nhân viên có bong bóng thoại trên đầu và chào 5 người.']],
      lines: [['您好，請隨意參觀。', 'Xin chào! Mời bạn thong thả tham quan.'], ['歡迎光臨。去過的房間可以在地圖上點選直達。', 'Rất vui được gặp bạn. Nhấn vào phòng đã đến trên bản đồ để tới đó ngay.'],
        ['天花板的燈光也別錯過。', 'Đừng bỏ lỡ những ngọn đèn trên trần nhé.'], ['想拍照的話，推薦您去紅色休息廳。', 'Nếu chụp ảnh, tôi gợi ý phòng chờ đỏ.'], ['謝謝您的問候，祝您玩得愉快。', 'Cảm ơn bạn đã chào. Chúc bạn vui vẻ!']]
    },
    umbrella: {
      text: [['遺失的雨傘', '找到宴會休息廳裡的紅色雨傘，把它送到接待處。'], ['Chiếc ô thất lạc', 'Hãy tìm chiếc ô đỏ ở phòng chờ tiệc và mang đến quầy lễ tân.']],
      lines: [['已拿到雨傘，請送到接待處。', 'Bạn đã nhặt được ô. Hãy mang đến quầy lễ tân.'], ['雨傘已交給接待處，會歸還給失主。', 'Đã gửi lại ô. Chúng tôi sẽ trả cho chủ nhân.']]
    }
  };
  const pair = (p) => (p ? { 'zh-Hant': p[0], vi: p[1] } : {});
  const errands = (all) => {
    Object.keys(ERRANDS).forEach((id) => { Object.assign(all[id], pair(ERRANDS[id].text)); (ERRANDS[id].lines || []).forEach((p, i) => Object.assign(all[id].lines[i], pair(p))); });
    return all;
  };
  // Which language the walk opens in: the saved one, else the phone's. Same rules as phoneLang() in chibi-settings.js, also for a saved
  // 'ru' from before 12-28; other phones without a saved language stay with walk.html's own rule (Korean).
  const start = (saved, phone) => {
    if (saved && saved !== 'ru') return saved;
    const tag = String(phone || 'ko').toLowerCase().replace(/_/g, '-');
    const id = /^zh\b(?!.*-hans).*-(hant|tw|hk|mo)\b/.test(tag) ? 'zh-Hant' : tag.split('-')[0];
    return saved === 'ru' && !['ko', 'en', 'zh', 'zh-Hant', 'ja', 'vi'].includes(id) ? 'en' : id;
  };
  return { start, names, ui, room: (id) => pair(ROOMS[id]), stop: (title) => pair(STOPS[title]), errands };
})();
