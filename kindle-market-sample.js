// Selected factual metadata, Asaniczka, Amazon Kindle Books Dataset 2023, ODC-By 1.0.
// https://opendatacommons.org/licenses/by/1-0/ ? Source below. Unknown counts are null.
(function () {
'use strict';
const source = 'https://www.kaggle.com/datasets/asaniczka/amazon-kindle-books-dataset-2023-130k-books';
const listings = [
  ["Cozy fantasy", "B0B3755RV9", "Legends & Lattes: A Novel of High Fantasy and Low Stakes", "Travis Baldree", 9.99, 4.6, 16287, false, null, "Science Fiction & Fantasy", "Macmillan", "https://m.media-amazon.com/images/I/8161AymtanL._AC_UY218_.jpg"],
  ["Cozy fantasy", "B09MH8K8W2", "The Very Secret Society of Irregular Witches", "Sangu Mandanna", 9.99, 4.4, 8461, false, "2022-08-23", "Literature & Fiction", "Penguin Group (USA) LLC", "https://m.media-amazon.com/images/I/811uWETSK1L._AC_UY218_.jpg"],
  ["Cozy fantasy", "B08CJ86Y1W", "A Wizard's Guide To Defensive Baking", "T. Kingfisher", 4.99, 4.6, 8980, false, "2020-07-21", "Science Fiction & Fantasy", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/91mb4RjRCXL._AC_UY218_.jpg"],
  ["Cozy fantasy", "B08K936ZXR", "Between: A Cozy Fantasy Rom Com", "L. L. Starling", 7.99, 4.7, 994, true, "2020-10-31", "Science Fiction & Fantasy", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/81QixToHAnL._AC_UY218_.jpg"],
  ["Cozy fantasy", "B0BQPSZKJV", "The Bookshop and the Barbarian: A Cozy Fantasy Novel", "Morgan Stang", 2.99, 4.1, 1011, true, "2023-01-17", "Science Fiction & Fantasy", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/91T3qPvlNwL._AC_UY218_.jpg"],
  ["Cozy fantasy", "B07QPHT8CB", "The House in the Cerulean Sea", "TJ Klune", 12.99, 4.6, 43676, false, "2020-03-17", "Literature & Fiction", "Macmillan", "https://m.media-amazon.com/images/I/81PaRSYxv0L._AC_UY218_.jpg"],
  ["Cozy fantasy", "B0BT8S49LX", "Cursed Cocktails: A Cozy Fantasy (Tales of Aedrea)", "S.L. Rowland", 4.99, 4.5, 1185, true, null, "Science Fiction & Fantasy", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/81qEBbXRrXL._AC_UY218_.jpg"],
  ["Cozy fantasy", "B0BXXWGQCZ", "Drinks and Sinkholes: A Cozy Fantasy Mystery Novel (The Weary Dragon Inn Book 1)", "S. Usher Evans", 2.99, 4.5, null, false, null, "Mystery, Thriller & Suspense", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/8121kk3RcUL._AC_UY218_.jpg"],
  ["Cozy fantasy", "B018HMEK1M", "The Cupcake Witch: A Cozy Fantasy Romance (Magic in Chancellor Book 2)", "Melanie Karsak", 4.99, 4.5, 954, true, null, "Teen & Young Adult", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/91q-jRHUoUL._AC_UY218_.jpg"],
  ["Cozy fantasy", "B0C413N7YJ", "Bound by Honey: A Cozy Fantasy Romance", "Jamie Dalton", 2.99, 4.2, 231, true, null, "Science Fiction & Fantasy", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/81viWqQVI7L._AC_UY218_.jpg"],
  ["Cozy fantasy", "B01DB5ITIK", "Love, Lies, and Hocus Pocus: Beginnings (A Lily Singer Cozy Fantasy Adventure Book 1)", "Lydia Sherrer", 1.49, 4.3, 2532, false, null, "Teen & Young Adult", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/9160+G5PiDL._AC_UY218_.jpg"],
  ["Cozy fantasy", "B0C37ZVC87", "Scepters & Scrolls: A Cozy Fantasy (Illyrian Tales)", "S.R. Meadows", 3.99, 4.0, 222, true, null, "LGBTQ+ eBooks", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/81x6BqWo7yL._AC_UY218_.jpg"],
  ["Spanish short stories", "B078WRXYM7", "Spanish Short Stories for Beginners: 20 Captivating Short Stories to Learn Spanish & Grow Your Vocabulary the Fun Way! (Easy Spanish Stories nº 1) (Spanish Edition)", "Lingo Mastery", 4.99, 4.5, 1192, false, null, "Foreign Language", "", "https://m.media-amazon.com/images/I/817GYqXn7gL._AC_UY218_.jpg"],
  ["Spanish short stories", "B07HWZX3JB", "Short Stories in Spanish for Beginners: Read for pleasure at your level, expand your vocabulary and learn Spanish the fun way! (Teach Yourself nº 1) (Spanish Edition)", "Olly Richards", 1.99, 4.6, 3003, false, null, "Literature & Fiction", "Hachette Book Group", "https://m.media-amazon.com/images/I/81fFm2i8PPL._AC_UY218_.jpg"],
  ["Spanish short stories", "B0819KKSC5", "Short Stories in Spanish for Intermediate Learners: Read for pleasure at your level, expand your vocabulary and learn Spanish the fun way! (Spanish Edition)", "Olly Richards", 5.99, 4.6, 881, false, null, "Foreign Language", "Hachette Book Group", "https://m.media-amazon.com/images/I/81tSF2jqSyL._AC_UY218_.jpg"],
  ["Spanish short stories", "B09BDQXZPN", "Acquire Spanish with Short Stories: 20 Easy Spanish Short Stories For Beginners and Intermediates. Acquire Spanish the Natural Way (Spanish with stories nº 1) (Spanish Edition)", "Acquire A Lot", 2.99, 4.5, 105, true, null, "Foreign Language", "", "https://m.media-amazon.com/images/I/81lEXIMY8cL._AC_UY218_.jpg"],
  ["Spanish short stories", "B07DMZF4ZZ", "Intermediate Spanish Short Stories: 10 Captivating Short Stories to Learn Spanish & Grow Your Vocabulary the Fun Way! (Intermediate Spanish Stories nº 1) (Spanish Edition)", "Lingo Mastery", 4.99, 4.5, 319, false, null, "Foreign Language", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/81+8+1NhXNL._AC_UY218_.jpg"],
  ["Spanish short stories", "B096P9RH77", "Spanish Short Stories for Beginners: Learn Spanish Fast with Basic Stories in Spanish and English (Spanish Edition)", "Alex Torres", 9.99, 4.6, 71, false, null, "Foreign Language", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/71jRNVtLbIS._AC_UY218_.jpg"],
  ["Spanish short stories", "B08ZSY3SWS", "Spanish Short Stories for Beginners: 25 Engaging Short Stories to Build Your Vocabulary and Learn the Fast & Fun Way! (Spanish Made Easy) (Spanish Edition)", "Fluency Faster", 4.99, 4.4, 335, true, null, "Foreign Language", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/71AnA2ye9wL._AC_UY218_.jpg"],
  ["Spanish short stories", "B078H76PB7", "Spanish short stories for beginners (A1-A2): Las galletas de la suerte. Downloadable free Audio. English Edition: Learn Spanish. Improve Spanish Reading. ... Aprender español. Novel. (Spanish Edition)", "Teresa Garviar", 3.1, 4.0, 28, true, null, "Foreign Language", "", "https://m.media-amazon.com/images/I/818hlbol0vL._AC_UY218_.jpg"],
  ["Spanish short stories", "B0767FRQCF", "Spanish Short Stories for Beginners: Learn Latin American Spanish Naturally (Spanish Edition)", "Channel Reader", 2.99, 4.6, 181, true, null, "Foreign Language", "", "https://m.media-amazon.com/images/I/81cNcJtSrrL._AC_UY218_.jpg"],
  ["Spanish short stories", "B01MSVHG86", "Spanish Short Stories for Beginners + Audio Download: Improve your Spanish Listening and Reading Comprehension Skills (Easy Spanish Beginner Stories nº 1) (Spanish Edition)", "Claudia Orea", 6.9, 4.4, 769, false, null, "Foreign Language", "", "https://m.media-amazon.com/images/I/81RkK4bV5-L._AC_UY218_.jpg"],
  ["Spanish short stories", "B07YB6P2P4", "Spanish Short Stories For Beginners: 56 Entertaining Short Stories To Refresh Your Spanish (Spanish Edition)", "Felipe Moya", 4.99, 4.4, 15, false, null, "Travel", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/817UaejAFFL._AC_UY218_.jpg"],
  ["Spanish short stories", "B084KJSKCV", "Spanish Short Stories for Beginners: 17 Engaging Stories with Common Words, Phrases and Easy Language Lessons. Learn How to Speak Spanish Like Crazy in Your Car and Master Your Vocabulary in 21 Days!", "International Learning Academy", 5.99, 3.8, 12, true, "2020-02-06", "Travel", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/918xghNEXLL._AC_UY218_.jpg"],
  ["Puppy training", "B07PFL8DJJ", "Puppy Training in 7 Easy Steps: Everything You Need to Know to Raise the Perfect Dog", "Zoom Room Dog Training", 8.99, 4.5, null, true, "2019-03-19", "Crafts, Hobbies & Home", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/81uZQzy7y4L._AC_UY218_.jpg"],
  ["Puppy training", "B00SZAHMIU", "Puppy Training: How to Housebreak Your Puppy In Just 7 Days", "Ken Phillips", 3.99, 4.2, null, true, "2015-01-29", "Science & Math", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/719qwFTPvSS._AC_UY218_.jpg"],
  ["Puppy training", "B0091LQJS6", "Training the Best Dog Ever: A 5-Week Program Using the Power of Positive Reinforcement", "Larry Kay", 11.99, 4.4, null, false, "2012-09-25", "Crafts, Hobbies & Home", "Hachette Book Group", "https://m.media-amazon.com/images/I/81TEEcowGXL._AC_UY218_.jpg"],
  ["Puppy training", "B001HL9C50", "Before and After Getting Your Puppy: The Positive Approach to Raising a Happy, Healthy, and Well-Behaved Dog", "Ian Dunbar", 9.99, 4.4, null, false, "2010-09-24", "Crafts, Hobbies & Home", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/51KLBNbrAqL._AC_UY218_.jpg"],
  ["Puppy training", "B08B47K5D9", "AKC Star Puppy - A Positive Behavioral Approach To Puppy Training", "Mary Burch", 9.95, 4.6, null, false, "2013-06-01", "Crafts, Hobbies & Home", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/61a4ayf99UL._AC_UY218_.jpg"],
  ["Puppy training", "B000SEFFA8", "My Smart Puppy (TM): Fun, Effective, and Easy Puppy Training", "Brian Kilcommons", 9.99, 4.3, null, false, "2008-11-15", "Crafts, Hobbies & Home", "Hachette Book Group", "https://m.media-amazon.com/images/I/81QuHN-XSBL._AC_UY218_.jpg"],
  ["Puppy training", "B08T6LS8DH", "The Ultimate Guide to Dog Training: Puppy Training to Advanced Techniques plus 50 Problem Behaviors Solved!", "Teoti Anderson", 8.99, 4.4, null, false, "2014-11-11", "Crafts, Hobbies & Home", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/915qWEsXa2L._AC_UY218_.jpg"],
  ["Puppy training", "B07B2FZHFS", "The Puppy Training Handbook: How To Raise The Dog Of Your Dreams", "Kaelin Munkelwitz", 5.99, 4.5, null, true, "2018-02-24", "Crafts, Hobbies & Home", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/81ByNQ9CC7L._AC_UY218_.jpg"],
  ["Puppy training", "B0BNW3Y6P8", "Australian Shepherd Puppy Training: The Complete Guide with the Essential Techniques for Raising and Training Your Aussie without Mistakes", "Polly Saunders", 9.99, 4.1, null, true, "2022-12-01", "Crafts, Hobbies & Home", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/91P0C2k0rqL._AC_UY218_.jpg"],
  ["Puppy training", "B09522VK7Y", "Australian Shepherd puppy training : The Complete Training Manual to Learn How to Rise, House Train, and Live Happily with Your New Furry Friend", "Sally Martin", 9.99, 4.3, null, true, "2021-05-15", "Crafts, Hobbies & Home", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/91f+RZuALiL._AC_UY218_.jpg"],
  ["Puppy training", "B0BFBZYXMR", "The Complete Puppy Training Manual: Everything You Need to Raise a Happy and Obedient Puppy", "Dale Buchanan", 7.99, 4.1, null, true, "2022-09-13", "Crafts, Hobbies & Home", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/717wNFwhJrL._AC_UY218_.jpg"],
  ["Puppy training", "B093Z7KB4R", "The Positive Puppy Training Blueprint: An 8 Week Step-By-Step Action Plan To Raise The Perfect Dog Using Proven Loving & Friendly Methods", "Sam Quinn", 4.8, 4.4, 299, true, "2021-05-01", "Crafts, Hobbies & Home", "Amazon.com Services LLC", "https://m.media-amazon.com/images/I/81LmiEAjoUS._AC_UY218_.jpg"]
].map(([niche,asin,title,author,price,rating,ratings,ku,published,category,seller,cover]) =>
  ({ niche, asin, title, author, price, rating, ratings, ku, published, category, seller:seller || null, cover,
     date: '2023-10', source, kind: 'archive' }));

const publisher = 'https://us.macmillan.com/books/9781250324610/thespellshop/';
const checked = '2026-12-20';
listings.push({ niche:'Cozy fantasy', asin:'B0CK72J9SS', title:'The Spellshop', author:'Sarah Beth Durst',
  published:'2024-07-09', pages:384, publisher:'Bramble', listPrice:12.99, date:checked, source:publisher,
  kind:'publisher', series:'The Spellshop', positioning:'Tình cảm kỳ ảo trong cộng đồng nhỏ, một thủ thư khởi nghiệp bằng phép thuật.' });
const traces = [
  ['B0CK72J9SS', 'store', 'Macmillan', publisher, 'Cho đọc chương đầu và chọn Kindle, Apple Books, NOOK, Bookshop, Google Play hoặc Kobo. Giá trên trang là giá đề xuất của NXB.'],
  ['B0CK72J9SS', 'promo', 'Reddit · r/CozyFantasy', 'https://www.reddit.com/r/CozyFantasy/comments/1l6e7wp/the_spellshop_on_sale/', 'Đợt giảm giá cũ xuống 1,99 USD. Một số độc giả tự kể đã mua. Chưa xác minh giao dịch hoặc giá hiện nay.'],
  ['B0CK72J9SS', 'review', 'YouTube · Megan Nagle', 'https://www.youtube.com/watch?v=5BSxQr_GOjY', 'Video đánh giá dẫn đến gian hàng Amazon của người giới thiệu, có công khai hoa hồng. Chưa xác nhận liên kết trực tiếp đến sách.', '2024-08-08'],
  ['B0B3755RV9', 'review', 'YouTube · Matt’s Fantasy Book Reviews', 'https://www.youtube.com/watch?v=PFOVVS0ZHUw', 'Chia sẻ cảm nhận ngay sau khi đọc, tránh tiết lộ nội dung.', '2022-03-23'],
  ['B0B3755RV9', 'review', 'YouTube · Zac’s (mostly) Fantasy & Sci-Fi', 'https://www.youtube.com/watch?v=TT4GYRQ3Nn8', 'Đánh giá sách và dẫn qua hồ sơ đọc trên Goodreads.', '2024-09-08'],
  ['B078WRXYM7', 'store', 'Lingo Mastery', 'https://www.lingomastery.com/spanish-short-stories-for-beginners/', 'Định vị A2+, truyện ngắn có tóm tắt song ngữ và câu hỏi. Gợi ý Audible kèm PDF, có lựa chọn Kindle và sách giấy trên Amazon.'],
  ['B078WRXYM7', 'sample', 'YouTube · Lingo Mastery Spanish', 'https://www.youtube.com/watch?v=5q4KXshCcP0', 'Cho nghe thử truyện và mời mua Kindle hoặc sách giấy qua link rút gọn. Chưa kiểm tra trang đích.', '2018-03-23'],
  ['B078WRXYM7', 'review', 'YouTube · LangJourney', 'https://www.youtube.com/watch?v=l7tUXdZO1gY', 'Giới thiệu bên trong sách kèm đường dẫn rút gọn được mô tả là Amazon. Chưa kiểm tra trang đích.', '2024-03-07'],
  ['B07PFL8DJJ', 'promo', 'YouTube · Zoom Room', 'https://www.youtube.com/watch?v=xE99WLN4NlA', 'Kênh cùng thương hiệu nêu lợi ích và trỏ tới ASIN 1641523433 của bản in. Chưa thấy link trực tiếp tới Kindle.', '2019-03-23']
].map(([asin,type,channel,url,note,published]) => ({ asin, type, channel, url, note, published, checked }));
// Public observations. The source page contained the link. No traffic or order data.
const spell = 'B0CK72J9SS', spanish = 'B078WRXYM7';
const kindle = id => 'https://www.amazon.com/dp/' + id;
const fiction = 'https://freshfiction.com/book.php?id=129963';
const paths = [
  [spanish,'club','Meetup · Los Angeles','https://www.meetup.com/polyglots-and-language-lovers-of-los-angeles/events/prnxxtyjcmbcc/',kindle(spanish),
    'Tìm người cùng luyện đọc và dịch tiếng Tây Ban Nha.','Trang sự kiện 21/09/2026 nêu tên sách dùng trong buổi đọc và gắn link mua ngay bên cạnh. Người tham dự cũng có thể chỉ nghe.'],
  [spanish,'club','Meetup · Boston','https://www.meetup.com/language-lovers-boston/events/316068681/',kindle(spanish),
    'Tìm buổi thực hành kỹ năng đọc.','Sự kiện 14/09/2026 có cùng người điều phối và nội dung tương tự nhóm Los Angeles. Hai trang không đồng nghĩa hai đối tác độc lập.'],
  [spanish,'sample','Lingo Mastery',traces[5].url,'https://geni.us/VPSa0',
    'Muốn xem sách có vừa trình độ A2 không.','Trang giải thích cấu trúc bài học và có nút mua trên Amazon. Chưa kiểm tra đích cuối.'],
  [spanish,'sample',traces[6].channel,traces[6].url,'https://amzn.to/2LUv4jB',
    'Muốn nghe thử trước khi mua.','Mô tả video mời chọn Kindle hoặc bản in.','description'],
  [spanish,'review',traces[7].channel,traces[7].url,'https://amzn.to/404NlRr',
    'Muốn xem bên trong sách.','Mô tả video giới thiệu sách có link Amazon rút gọn.','description'],
  [spell,'review','Curling Up by the Fire','https://curlingupbythefire.blogspot.com/2024/07/review-spellshop-by-sarah-beth-durst.html',kindle(spell),
    'Tìm truyện dịu nhẹ sau những cuốn nặng nề.','Blog ghi nhận bản đọc do NXB cung cấp, chia sẻ trải nghiệm và gắn link Kindle vào tên sách. Chưa rõ điều kiện hợp tác.','href','2024-07-20'],
  [spell,'list','Fresh Fiction · Fresh Pick','https://freshfiction.com/pick.php?id=7194',kindle(spell),
    'Tìm gợi ý sách chọn lọc theo ngày.','Trang tuyển chọn đặt lối đọc thử cạnh các lựa chọn mua, trong đó có Kindle.','href','2024-07-18'],
  [spell,'review','Fresh Fiction · Review','https://freshfiction.com/review.php?id=87366',kindle(spell),
    'Muốn đánh giá độ phù hợp trước khi đọc.','Bài nhận xét nêu cảm giác khi đọc và có các nút mua theo định dạng.','href','2024-07-07'],
  [spell,'sample','Macmillan',publisher,kindle(spell),
    'Muốn đọc chương mở đầu trước khi chọn cửa hàng.','Trang NXB cho đọc thử, nghe thử và chọn nhiều nơi mua, gồm Kindle.'],
  [spell,'series','Fresh Fiction · Hồ sơ sách',fiction,kindle(spell),
    'Tìm bản điện tử của một tựa đã biết.','Hồ sơ này là đích chung từ danh mục tác giả và bộ sách. Nút Kindle dẫn đến ASIN Mỹ.'],
  [spell,'series','Fresh Fiction · Tác giả','https://freshfiction.com/author.php?id=18944',fiction,
    'Tìm thêm sách của tác giả đã biết.','Mục phát hành tháng 7/2024 dẫn đến trang sách rồi mới có nút Kindle.'],
  [spell,'series','Fresh Fiction · Bộ sách','https://freshfiction.com/series.php?id=8322',fiction,
    'Muốn bắt đầu từ cuốn đầu tiên.','Mục số 1 trong bộ dẫn đến hồ sơ sách, cùng đích với trang tác giả.'],
  [spell,'deal','Reddit · r/CozyFantasy',traces[1].url,null,
    'Đang chờ mượn ở thư viện hoặc chờ giá thấp.','Một người nói đã hủy lượt chờ mượn sau khi thấy tin giá 1,99 USD. Người khác tự kể đã mua. Chưa biết họ dùng link nào.','reader'],
  [spell,'review',traces[2].channel,traces[2].url,'https://www.amazon.com/shop/megansreadingrevelations',
    'Tìm ý kiến của người giới thiệu.','Mô tả video công khai hoa hồng và dẫn đến gian hàng chung.','description'],
  ['B0B3755RV9','review','Curling Up by the Fire','https://curlingupbythefire.blogspot.com/2023/05/review-legends-lattes-by-travis-baldree.html',kindle('1250886082'),
    'Đọc nhận xét về sách trước khi mua.','Bài có ghi ASIN Kindle nhưng đường dẫn tiêu đề lại trỏ đến bản in.','href','2023-05-10'],
  ['B0B3755RV9','sample','Macmillan','https://us.macmillan.com/books/9781250886095/legendslattes/',kindle('B0B3755RV9'),
    'Muốn kiểm tra văn phong trước khi chọn phiên bản.','Trang ebook cho đọc thử, nhắc đến BookTok và có nút Kindle. Chưa xác định video nào từng dẫn tới giao dịch.'],
  ['B0091LQJS6','resource','Hachette · Ebook','https://www.hachettebookgroup.com/titles/larry-kay/training-the-best-dog-ever/9780761175025/',kindle('B0091LQJS6'),
    'Tìm lộ trình huấn luyện chó có thời hạn cụ thể.','Trang giới thiệu chương trình 5 tuần. Khi chọn ebook, nút Amazon Mỹ dẫn đúng ASIN Kindle.'],
  ['B0091LQJS6','resource','Hachette · Chọn định dạng','https://www.hachettebookgroup.com/titles/larry-kay/training-the-best-dog-ever/9780761168850/','https://www.hachettebookgroup.com/titles/larry-kay/training-the-best-dog-ever/9780761175025/',
    'Muốn đổi từ bản giấy sang bản điện tử.','Trên trang bản giấy, chọn ebook dẫn sang trang định dạng khác. Nút Amazon ở từng trang có đích khác nhau.'],
  ['B07PFL8DJJ','resource',traces[8].channel,traces[8].url,kindle('1641523433'),
    'Tìm tài liệu cho người mới nuôi chó.','Video trên kênh cùng thương hiệu gắn link bản in trong mô tả.','description']
].map(([asin,method,channel,source,target,need,note,proof='href',published]) =>
  ({ asin,method,channel,source,target,need,note,proof,published,checked }));
const sample = { listings, traces, paths };
if (typeof module !== 'undefined') module.exports = sample;
else globalThis.KindleMarketSample = sample;
})();
