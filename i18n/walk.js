// NOT LOADED since 12-28: walk.html was replaced by the walk built from the floor plans, which has all six languages inside. Kept for the
// stamps and errands of the walk before it, in case they come back. What follows describes that older build.
// Russian and Vietnamese for walk.html, which is a built file with Korean, English, Chinese and Japanese inside (user 12-26; before, both
// languages opened the walk in English). walk.html reads window.slwMore at five places; a new build needs those places again
// (tests/translation-check.js looks for them). Rooms are keyed by id, stops by their English title.
window.slwMore = (() => {
  'use strict';
  const names = { ru: 'Русский', vi: 'Tiếng Việt' };
  const ui = {
    ru: {
      menu: 'Настройки', full: 'Полный экран', home: 'Вернуться к Chibion', title: 'Прогулка Seven Luck', sub: '3D-пространство по видеотуру филиала Gangnam COEX', enter: 'Войти', loading: 'Загрузка',
      fail: 'Не удалось открыть 3D. Включите аппаратное ускорение в браузере и обновите страницу.', note: 'Воссозданная планировка, не настоящий план', notice: 'Это концепт, а не официальный сервис Seven Luck. Планировка отличается от настоящей',
      keys: 'WASD — идти · Shift — бежать · Space — прыжок · Мышь — обзор · Колесо — масштаб', touch: 'Слева: идти · Справа: обзор · Два пальца: масштаб', jump: 'Прыжок', map: 'Увеличить карту', sound: 'Звук',
      jumpTo: 'Нажмите на комнату, где вы уже были, чтобы перейти туда. Планировка воссоздана.', locked: 'Вы ещё не были в этой комнате. Сначала дойдите до неё пешком.', stamps: 'Печати', next: 'Далее', here: 'Прямо перед вами',
      book: 'Книга печатей', got: 'Печать получена', place: 'Об этом месте', close: 'Закрыть', reset: 'Начать заново', sure: 'Нажмите ещё раз, чтобы стереть', done: 'Тур завершён', doneText: 'Вы собрали все двенадцать печатей.',
      bookText: 'Войдите в отмеченное кольцо, чтобы получить печать. Порядок не важен.', quality: 'Качество', qAuto: 'Качество: авто', qSharp: 'Качество: чётко', qFast: 'Качество: быстро', extras: 'Лёгкие задания',
      guide: 'Показать путь', guiding: 'Веду', finished: 'Готово', cleared: 'Задание выполнено', intro: 'Вас ждут три лёгких задания. Откройте панель печатей, чтобы их посмотреть.',
      slow: 'Браузер не использует видеокарту, поэтому возможны задержки. В Chrome или Edge откройте «Настройки» → «Система», включите графическое ускорение и перезапустите браузер.', lang: 'Язык'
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
    exterior: ['Фасад', 'Bên ngoài'], lobby: ['Вход и лобби', 'Lối vào · Sảnh'], main_floor: ['Главный игровой зал', 'Sảnh chơi chính'], slot_aisle: ['Зона слотов', 'Khu máy slot'],
    electronic: ['Электронные столы', 'Khu bàn điện tử'], vip_floor: ['VIP-зал', 'Tầng VIP'], banquet: ['Банкетный лаунж', 'Phòng chờ tiệc'], reception: ['Ресепшен', 'Lễ tân'], red_lounge: ['Красный лаунж', 'Phòng chờ đỏ'],
    geo_floor: ['Геометрический зал', 'Sảnh hoa văn hình học'], private_salon: ['Частный салон', 'Phòng riêng'], premium: ['Премиум-столы', 'Bàn cao cấp'], corridor: ['Коридор', 'Hành lang'], private_room: ['Частная комната с эл. столами', 'Phòng bàn điện tử riêng']
  };
  const STOPS = {
    'Arrival': [['Прибытие', 'Здание из чёрного камня рядом с COEX, усыпанное светящимися треугольниками. Перейдите дорогу и идите по зелёному ковру.'], ['Đến nơi', 'Tòa nhà đá đen cạnh COEX, lấp lánh những ngọn đèn tam giác. Hãy qua đường và đi theo tấm thảm xanh vào trong.']],
    'The tour begins': [['Тур начинается', 'Сегодня день частного тура. Стрелка слева вверху указывает следующее место.'], ['Bắt đầu tham quan', 'Hôm nay là ngày tham quan riêng. Mũi tên ở góc trên bên trái sẽ chỉ nơi tiếp theo.']],
    'Main gaming floor': [['Главный игровой зал', 'Самый большой зал: сводчатый потолок и колонны со светящимися кольцами. По обе стороны стоят столы.'], ['Sảnh chơi chính', 'Sảnh lớn nhất, có trần vòm và những cột gắn vòng sáng. Hai bên là các khu bàn chơi.']],
    'Blackjack table': [['Стол для блэкджека', 'Гости сидят вдоль дуги, дилер стоит с внутренней стороны. На угловом экране показана информация о столе.'], ['Bàn blackjack', 'Khách ngồi dọc phía cong, người chia bài đứng phía trong. Màn hình ở góc hiển thị thông tin bàn.']],
    'Slot machine zone': [['Зона слотов', 'Ряды автоматов под золотыми навесами. Прогуляйтесь между ними.'], ['Khu máy slot', 'Những hàng máy nằm dưới mái che vàng. Hãy dạo bước giữa các hàng.']],
    'Jackpot moment': [['Момент джекпота', 'Здесь воссоздана сцена джекпота из видеотура. Взгляните на миг вверх.'], ['Khoảnh khắc jackpot', 'Nơi tái hiện cảnh jackpot trong video tham quan. Hãy ngước nhìn lên một chút.']],
    'Electronic tables': [['Электронные столы', 'Ряды личных экранов и синих кресел перед одним большим экраном.'], ['Khu bàn điện tử', 'Khu vực có các màn hình cá nhân và ghế xanh xếp hàng, hướng về một màn hình lớn.']],
    'VIP floor': [['VIP-зал', 'Его узнают по ковру с золотыми завитками и овальному потолку со скрытой подсветкой.'], ['Tầng VIP', 'Nổi bật với thảm xoắn ốc vàng và trần hình bầu dục có đèn hắt sáng.']],
    'Banquet lounge': [['Банкетный лаунж', 'Место отдыха с круглыми столами. Посмотрите вверх, на золотые купола.'], ['Phòng chờ tiệc', 'Không gian nghỉ ngơi với những chiếc bàn tròn. Hãy ngước nhìn các mái vòm vàng trên trần.']],
    'Red lounge': [['Красный лаунж', 'Место для фото с кольцевой люстрой и красным ковром с лучами.'], ['Phòng chờ đỏ', 'Góc chụp ảnh có đèn chùm hình vòng và thảm đỏ hoa văn tỏa tròn.']],
    'Private salon': [['Частный салон', 'Комната вокруг одного большого овального стола. Вдоль стен висят золотые портьеры.'], ['Phòng riêng', 'Căn phòng xoay quanh một chiếc bàn bầu dục lớn, rèm vàng bao quanh tường.']],
    'Private e-table room': [['Частная комната с эл. столами', 'Последняя комната тура: мраморные стены и белый ступенчатый потолок.'], ['Phòng bàn điện tử riêng', 'Căn phòng cuối của chuyến tham quan. Hãy ngắm tường đá cẩm thạch và trần trắng xếp tầng.']],
    'Reception': [['Ресепшен', 'Проход между двумя стойками ведёт в геометрический зал.'], ['Lễ tân', 'Đi qua cửa giữa hai quầy lễ tân là đến sảnh hoa văn hình học.']],
    'Geometric floor': [['Геометрический зал', 'Зал с ковром из синих и золотых осколков. Отсюда можно пройти в салон, к премиум-столам и в коридор.'], ['Sảnh hoa văn hình học', 'Sảnh trải thảm hoa văn mảnh xanh và vàng. Từ đây rẽ sang phòng riêng, bàn cao cấp và hành lang.']],
    'Premium tables': [['Премиум-столы', 'Спокойная зона столов с кессонным потолком и коричневыми креслами.'], ['Bàn cao cấp', 'Khu bàn trầm lắng với trần ô vuông và ghế nâu.']],
    'Corridor': [['Коридор', 'Проход вдоль рифлёных стенных панелей. В конце — последняя комната.'], ['Hành lang', 'Lối đi dọc các tấm ốp tường có rãnh. Căn phòng cuối nằm ở cuối hành lang.']]
  };
  const ERRANDS = {
    clover: { text: [['Найдите клеверы', 'Соберите 7 зелёных четырёхлистных клеверов, спрятанных в комнатах.'], ['Tìm cỏ bốn lá', 'Hãy gom đủ 7 cây cỏ bốn lá màu xanh ẩn trong các phòng.']] },
    greet: {
      text: [['Поздоровайтесь с персоналом', 'Подойдите к сотрудникам с облачком над головой и поздоровайтесь с пятью из них.'], ['Chào nhân viên', 'Đến gần nhân viên có bong bóng thoại trên đầu và chào 5 người.']],
      lines: [['Здравствуйте! Осматривайтесь не спеша.', 'Xin chào! Mời bạn thong thả tham quan.'], ['Рады вас видеть. В комнаты, где вы были, можно перейти прямо с карты.', 'Rất vui được gặp bạn. Nhấn vào phòng đã đến trên bản đồ để tới đó ngay.'],
        ['Не пропустите светильники на потолке.', 'Đừng bỏ lỡ những ngọn đèn trên trần nhé.'], ['Для фото советую красный лаунж.', 'Nếu chụp ảnh, tôi gợi ý phòng chờ đỏ.'], ['Спасибо, что поздоровались. Приятного визита!', 'Cảm ơn bạn đã chào. Chúc bạn vui vẻ!']]
    },
    umbrella: {
      text: [['Потерянный зонт', 'Найдите красный зонт в банкетном лаунже и отнесите его на ресепшен.'], ['Chiếc ô thất lạc', 'Hãy tìm chiếc ô đỏ ở phòng chờ tiệc và mang đến quầy lễ tân.']],
      lines: [['Зонт у вас. Отнесите его на ресепшен.', 'Bạn đã nhặt được ô. Hãy mang đến quầy lễ tân.'], ['Зонт сдан. Мы вернём его владельцу.', 'Đã gửi lại ô. Chúng tôi sẽ trả cho chủ nhân.']]
    }
  };
  const pair = (p) => (p ? { ru: p[0], vi: p[1] } : {});
  const errands = (all) => {
    Object.keys(ERRANDS).forEach((id) => { Object.assign(all[id], pair(ERRANDS[id].text)); (ERRANDS[id].lines || []).forEach((p, i) => Object.assign(all[id].lines[i], pair(p))); });
    return all;
  };
  return { names, ui, room: (id) => pair(ROOMS[id]), stop: (title) => pair(STOPS[title]), errands };
})();
