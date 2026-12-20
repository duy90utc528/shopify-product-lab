# Kiểm tra đường đến sách Kindle Mỹ · 2026-12-20

[Đọc kết luận và phương pháp](THU-THAP-100.md) · [Danh mục đầu vào](pilot100.json) · [Bằng chứng đã chọn](field100.json)

Dữ liệu thư mục rút gọn từ [Asaniczka, Amazon Kindle Books Dataset 2023](https://www.kaggle.com/datasets/asaniczka/amazon-kindle-books-dataset-2023-130k-books) theo [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/) và [Macmillan](https://us.macmillan.com/books/9781250324610/thespellshop/).

Đã hoàn tất ba truy vấn cho **100/100 ASIN**. Có 54 ASIN có dấu vết, trong đó 13 có URL trực tiếp. Còn 46 ASIN chưa tìm thấy trong phạm vi quét. Xem các lỗi nguồn trước khi đánh giá.

**23 cặp trang và ASIN** trên 22 trang thuộc 4 tên miền. Một trang có thể dẫn đến nhiều sách. Số lần nhắc chỉ là kết quả ghép tựa và tác giả. Chưa xác minh ấn bản, lượt nhấp hay đơn hàng từ những lần nhắc này.

Trong 286 định danh kênh, 46 có ít nhất hai ASIN trên ít nhất hai trang, 9 có thêm bài khớp trong 365 ngày qua. Sau khi duyệt theo ngách còn **4 đầu mối nghiên cứu**, trong đó **0 nơi có bằng chứng nhận đề xuất miễn phí**. Chưa đo nhu cầu mua. Tạm dừng viết sách.

## Phạm vi

| Nguồn | Thành công / lần chạy | Dòng trả về hoặc trang đọc | Lỗi hoặc thiếu một phần |
|---|---:|---:|---:|
| apple | 100 / 100 | 1883 | 0 |
| hn | 100 / 100 | 15 | 0 |
| hn-title | 100 / 100 | 924 | 0 |
| sites | 10 / 16 | 63 | 8 |
| youtube | 15 / 15 | 120 | 0 |
| verification | 16 / 16 | 16 | 0 |

- sites · bookriot.com · manual\_rate\_review
- sites · curlingupbythefire.blogspot.com · partial, source\_http\_302
- sites · fourminutebooks.com · no\_readable\_index\_or\_pages, xml\_required
- sites · jamesclear.com · partial, source\_http\_301
- sites · readingraphics.com · no\_readable\_index\_or\_pages, ParseError
- sites · www.beyondthetodolist.com · manual\_rate\_review
- sites · www.hachettebookgroup.com · no\_readable\_index\_or\_pages, source\_http\_404
- sites · www.whole-dog-journal.com · manual\_rate\_review

## Theo ngách

| Ngách | Mẫu | Có dấu vết | Có link đúng | Kênh lặp | Đầu mối |
|---|---:|---:|---:|---:|---:|
| Cozy fantasy | 20 | 9 | 1 | 8 | 2 |
| Spanish short stories | 20 | 2 | 0 | 1 | 0 |
| Puppy training | 20 | 5 | 1 | 0 | 0 |
| Habits and productivity | 20 | 19 | 7 | 25 | 0 |
| Software development | 20 | 19 | 4 | 9 | 2 |

## Kênh lặp có bài gần đây

Ngày ghi ở đây là ngày đăng mới nhất trong các bài khớp. Xem một số bài đại diện theo ASIN trong cột cuối.

| Kênh | ASIN | Mới nhất | Quyết định và lý do | Ví dụ |
|---|---:|---|---|---|
| [Book Overflow](https://bookoverflow.io/) | 5 | 2026-11-13 | **Nghiên cứu** Carter Morgan và Nathan Toups thảo luận sách kỹ thuật với tác giả. Chỉ khảo sát cơ hội biên tập cho người có ca thực tế. Tách gói tài trợ có phí. | [B09J2CMJZY](https://podcasts.apple.com/us/podcast/id1745257325?i=1000801694604) · [B07VRS84D1](https://podcasts.apple.com/us/podcast/id1745257325?i=1000788423579) |
| [The Pragmatic Engineer](https://podcasts.apple.com/us/podcast/id1769051199?i=1000763097607) | 3 | 2026-10-29 | **Nghiên cứu** Gergely Orosz phỏng vấn chuyên gia về hệ thống dữ liệu. Tìm tiêu chí chọn khách có kinh nghiệm triển khai thật. Chưa rõ đường đề xuất miễn phí. | [B0859PF5HB](https://podcasts.apple.com/us/podcast/id1769051199?i=1000798715707) · [B06XPJML5D](https://podcasts.apple.com/us/podcast/id1769051199?i=1000763097607) |
| [Lit on Fire](https://www.iheart.com/podcast/269-lit-on-fire-329442453/episode/sl-rowland-jordancon-interview-3-330777509/) | 2 | 2026-07-17 | **Nghiên cứu** Elizabeth Hahn và Peter Whetzel có phỏng vấn S.L. Rowland. Kiểm tra cách chọn khách và khả năng bàn về nhân vật đổi nghề. Chưa rõ phí, điều kiện nhận tác giả mới và AI. | [B07QPHT8CB](https://podcasts.apple.com/us/podcast/id1868231800?i=1000777279978) · [B0BT8S49LX](https://podcasts.apple.com/us/podcast/id1868231800?i=1000756901743) |
| [Worlds Within: A Fantasy Book Podcast](https://www.buzzsprout.com/2544531/episodes) | 2 | 2026-11-03 | **Nghiên cứu** Alyssa Curtis và Ash Christine bàn về thế giới và giác quan trong fantasy. Tìm tiêu chí chọn sách indie và khả năng thảo luận về nghề thủ công trong truyện. Chưa rõ phí và chính sách AI. | [B0B3755RV9](https://podcasts.apple.com/us/podcast/id1845451362?i=1000799553491) · [B0CK72J9SS](https://podcasts.apple.com/us/podcast/id1845451362?i=1000793373874) |
| [The Power Playlist](https://podcasts.apple.com/us/podcast/the-power-playlist/id1875405818) | 5 | 2026-09-29 | **Tạm gác** Kênh tóm tắt có sử dụng AI. Chưa xác định được người tuyển chọn hoặc cách giới thiệu tác giả. | [B00Z3FRYB0](https://podcasts.apple.com/us/podcast/id1875405818?i=1000792256815) · [B07DBRBP7G](https://podcasts.apple.com/us/podcast/id1875405818?i=1000783692556) |
| [15 Minuti — Riassunti di libri](https://podcasts.apple.com/us/podcast/id6825272041?i=1000806721191) | 3 | 2026-12-17 | **Tạm gác** Các tập khớp tóm tắt bằng tiếng Ý, ngoài tệp người đọc tiếng Anh của lần thử. | [B07VRS84D1](https://podcasts.apple.com/us/podcast/id6825272041?i=1000807999146) · [B001GSTOAM](https://podcasts.apple.com/us/podcast/id6825272041?i=1000807237413) |
| [The Tim Ferriss Show](https://podcasts.apple.com/us/podcast/id863897795?i=1000743413060) | 4 | 2026-07-02 | **Tạm gác** Có khách mời nổi tiếng và nội dung được phát lại. Chưa thấy đường tiếp cận phù hợp cho tác giả mới trong mẫu. | [B00KWG9M2E](https://podcasts.apple.com/us/podcast/id863897795?i=1000775210987) · [B00G1J1D28](https://podcasts.apple.com/us/podcast/id863897795?i=1000743413060) |
| [I Migliori Riassunti di Libri di StoryShots – Riassunto Libro in 5 Minuti](https://podcasts.apple.com/us/podcast/id1875185736?i=1000774031870) | 2 | 2026-09-03 | **Tạm gác** Các tập khớp tóm tắt bằng tiếng Ý, ngoài tệp người đọc tiếng Anh của lần thử. | [B078Y98RG8](https://podcasts.apple.com/us/podcast/id1875185736?i=1000787570213) · [B0030V0PEW](https://podcasts.apple.com/us/podcast/id1875185736?i=1000774031870) |
| [Productivity Game](https://podcasts.apple.com/us/podcast/id6822075019?i=1000797792757) | 2 | 2026-11-26 | **Tạm gác** Hai tập khớp cùng ngày 26/11/2026. Cần kiểm tra chủ sở hữu, lịch biên tập và cách nhận đề xuất. | [B005ERIRZE](https://podcasts.apple.com/us/podcast/id6822075019?i=1000797792757) · [B0030V0PEW](https://podcasts.apple.com/us/podcast/id6822075019?i=1000798319248) |

## Đối chiếu từng ASIN

Ba truy vấn gồm Apple Podcasts, Hacker News theo ASIN và Hacker News theo tựa. Số link và lần nhắc tính theo URL nguồn đã gộp trùng. Cột cuối chỉ liệt kê trang trỏ đúng ASIN.

| ASIN | Sách | Ngách | Truy vấn | Lần nhắc | Link đúng | Trang nguồn |
|---|---|---|---:|---:|---:|---|
| [B0B3755RV9](https://www.amazon.com/dp/B0B3755RV9) | Legends & Lattes: A Novel of High Fantasy and Low Stakes | Cozy fantasy | 3/3 | 31 | 0 |  |
| [B09MH8K8W2](https://www.amazon.com/dp/B09MH8K8W2) | The Very Secret Society of Irregular Witches | Cozy fantasy | 3/3 | 1 | 0 |  |
| [B08CJ86Y1W](https://www.amazon.com/dp/B08CJ86Y1W) | A Wizard's Guide To Defensive Baking | Cozy fantasy | 3/3 | 6 | 0 |  |
| [B08K936ZXR](https://www.amazon.com/dp/B08K936ZXR) | Between: A Cozy Fantasy Rom Com | Cozy fantasy | 3/3 | 0 | 0 |  |
| [B0BQPSZKJV](https://www.amazon.com/dp/B0BQPSZKJV) | The Bookshop and the Barbarian: A Cozy Fantasy Novel | Cozy fantasy | 3/3 | 0 | 0 |  |
| [B07QPHT8CB](https://www.amazon.com/dp/B07QPHT8CB) | The House in the Cerulean Sea | Cozy fantasy | 3/3 | 25 | 0 |  |
| [B0BT8S49LX](https://www.amazon.com/dp/B0BT8S49LX) | Cursed Cocktails: A Cozy Fantasy (Tales of Aedrea) | Cozy fantasy | 3/3 | 2 | 0 |  |
| [B0BXXWGQCZ](https://www.amazon.com/dp/B0BXXWGQCZ) | Drinks and Sinkholes: A Cozy Fantasy Mystery Novel (The Weary Dragon Inn Book 1) | Cozy fantasy | 3/3 | 0 | 0 |  |
| [B018HMEK1M](https://www.amazon.com/dp/B018HMEK1M) | The Cupcake Witch: A Cozy Fantasy Romance (Magic in Chancellor Book 2) | Cozy fantasy | 3/3 | 0 | 0 |  |
| [B0C413N7YJ](https://www.amazon.com/dp/B0C413N7YJ) | Bound by Honey: A Cozy Fantasy Romance | Cozy fantasy | 3/3 | 0 | 0 |  |
| [B01DB5ITIK](https://www.amazon.com/dp/B01DB5ITIK) | Love, Lies, and Hocus Pocus: Beginnings (A Lily Singer Cozy Fantasy Adventure Book 1) | Cozy fantasy | 3/3 | 0 | 0 |  |
| [B0C37ZVC87](https://www.amazon.com/dp/B0C37ZVC87) | Scepters & Scrolls: A Cozy Fantasy (Illyrian Tales) | Cozy fantasy | 3/3 | 0 | 0 |  |
| [B0CK72J9SS](https://www.amazon.com/dp/B0CK72J9SS) | The Spellshop | Cozy fantasy | 3/3 | 19 | 1 | [1 · curlingupbythefire.blogspot.com](https://curlingupbythefire.blogspot.com/2024/07/review-spellshop-by-sarah-beth-durst.html) |
| [B07MTZ3VF6](https://www.amazon.com/dp/B07MTZ3VF6) | Of Mice and Murder: a bookishly cute cozy fantasy with spice (Nevermore Bookshop Mysteries Book 2) | Cozy fantasy | 3/3 | 0 | 0 |  |
| [B0C5N7RFPG](https://www.amazon.com/dp/B0C5N7RFPG) | Cozy Isekai Craftsman: Lockwood: (A Cozy Fantasy LitRPG Series) | Cozy fantasy | 3/3 | 0 | 0 |  |
| [B0BKQDVSQ4](https://www.amazon.com/dp/B0BKQDVSQ4) | Painting the Blues in Gretna Green: Paranormal Women's Fiction Cozy Fantasy Novel (Midlife Recorder Book 2) | Cozy fantasy | 3/3 | 0 | 0 |  |
| [B07MVLVWMD](https://www.amazon.com/dp/B07MVLVWMD) | A Dead and Stormy Night: a cozy fantasy with spice (Nevermore Bookshop Mysteries Book 1) | Cozy fantasy | 3/3 | 1 | 0 |  |
| [B0C41ZZMYP](https://www.amazon.com/dp/B0C41ZZMYP) | Bound By Blood: A Cozy Fantasy Romance with Hearty Soup, An Ugly Pup, a Cursed Blood Fae, and a Lonely Human | Cozy fantasy | 3/3 | 0 | 0 |  |
| [B0CB9DXTVD](https://www.amazon.com/dp/B0CB9DXTVD) | Can't Spell Treason Without Tea (Tomes & Tea Book 1) | Cozy fantasy | 3/3 | 5 | 0 |  |
| [B09ZB77JZR](https://www.amazon.com/dp/B09ZB77JZR) | How to Get a Girlfriend (When You're a Terrifying Monster): A Cozy Fantasy Romance (Monster Girlfriend Book 1) | Cozy fantasy | 3/3 | 1 | 0 |  |
| [B078WRXYM7](https://www.amazon.com/dp/B078WRXYM7) | Spanish Short Stories for Beginners: 20 Captivating Short Stories to Learn Spanish & Grow Your Vocabulary the Fun Way! (Easy Spanish Stories nº 1) (Spanish Edition) | Spanish short stories | 3/3 | 2 | 0 |  |
| [B07HWZX3JB](https://www.amazon.com/dp/B07HWZX3JB) | Short Stories in Spanish for Beginners: Read for pleasure at your level, expand your vocabulary and learn Spanish the fun way! (Teach Yourself nº 1) (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B0819KKSC5](https://www.amazon.com/dp/B0819KKSC5) | Short Stories in Spanish for Intermediate Learners: Read for pleasure at your level, expand your vocabulary and learn Spanish the fun way! (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B09BDQXZPN](https://www.amazon.com/dp/B09BDQXZPN) | Acquire Spanish with Short Stories: 20 Easy Spanish Short Stories For Beginners and Intermediates. Acquire Spanish the Natural Way (Spanish with stories nº 1) (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B07DMZF4ZZ](https://www.amazon.com/dp/B07DMZF4ZZ) | Intermediate Spanish Short Stories: 10 Captivating Short Stories to Learn Spanish & Grow Your Vocabulary the Fun Way! (Intermediate Spanish Stories nº 1) (Spanish Edition) | Spanish short stories | 3/3 | 1 | 0 |  |
| [B096P9RH77](https://www.amazon.com/dp/B096P9RH77) | Spanish Short Stories for Beginners: Learn Spanish Fast with Basic Stories in Spanish and English (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B08ZSY3SWS](https://www.amazon.com/dp/B08ZSY3SWS) | Spanish Short Stories for Beginners: 25 Engaging Short Stories to Build Your Vocabulary and Learn the Fast & Fun Way! (Spanish Made Easy) (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B078H76PB7](https://www.amazon.com/dp/B078H76PB7) | Spanish short stories for beginners (A1-A2): Las galletas de la suerte. Downloadable free Audio. English Edition: Learn Spanish. Improve Spanish Reading. ... Aprender español. Novel. (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B0767FRQCF](https://www.amazon.com/dp/B0767FRQCF) | Spanish Short Stories for Beginners: Learn Latin American Spanish Naturally (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B01MSVHG86](https://www.amazon.com/dp/B01MSVHG86) | Spanish Short Stories for Beginners + Audio Download: Improve your Spanish Listening and Reading Comprehension Skills (Easy Spanish Beginner Stories nº 1) (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B07YB6P2P4](https://www.amazon.com/dp/B07YB6P2P4) | Spanish Short Stories For Beginners: 56 Entertaining Short Stories To Refresh Your Spanish (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B084KJSKCV](https://www.amazon.com/dp/B084KJSKCV) | Spanish Short Stories for Beginners: 17 Engaging Stories with Common Words, Phrases and Easy Language Lessons. Learn How to Speak Spanish Like Crazy in Your Car and Master Your Vocabulary in 21 Days! | Spanish short stories | 3/3 | 0 | 0 |  |
| [B0B8YQQY46](https://www.amazon.com/dp/B0B8YQQY46) | Short Stories in Spanish for Beginners, Volume 2: Read for pleasure at your level, expand your vocabulary and learn Spanish the fun way with Teach Yourself Graded Readers (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B01NBCISQI](https://www.amazon.com/dp/B01NBCISQI) | Spanish Novels: Begginer's Bundle A1 - Five Spanish Short Stories for Beginners in a Single Book (Learn Spanish Boxset #1) (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B07F927RP9](https://www.amazon.com/dp/B07F927RP9) | Spanish A1 Graded Reader Collection: Short Spanish stories for Beginners (Spanish A1 Graded Readers) (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B01N7DSOKI](https://www.amazon.com/dp/B01N7DSOKI) | Spanish Novels: Pre Intermediate's Bundle A2 - Five Spanish Short Stories for Pre Intermediates in a Single Book (Learn Spanish Boxset #2) (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B09XVJ1ZG6](https://www.amazon.com/dp/B09XVJ1ZG6) | Spanish Short Stories For Intermediate Level: Volume 2, Acquire Spanish With Short Stories, 20 Easy Spanish Short Stories For Intermediates. Learn Spanish ... Way (Spanish with stories) (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B07Z89YNPQ](https://www.amazon.com/dp/B07Z89YNPQ) | Spanish Short Stories for Beginners Volume 2: 20 Captivating Short Stories to Learn Spanish & Grow Your Vocabulary the Fun Way! (Easy Spanish Stories) (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B01APP12IS](https://www.amazon.com/dp/B01APP12IS) | Spanish Novels: Crimen en Barcelona (Short Stories for Intermediates B1) (Spanish Novels Series nº 13) (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B0CHSFJNKL](https://www.amazon.com/dp/B0CHSFJNKL) | Short Spanish Stories for Beginners: Learn Beginner Spanish With 20 Exciting Tales! (Easy Spanish Lessons) (Spanish Edition) | Spanish short stories | 3/3 | 0 | 0 |  |
| [B07PFL8DJJ](https://www.amazon.com/dp/B07PFL8DJJ) | Puppy Training in 7 Easy Steps: Everything You Need to Know to Raise the Perfect Dog | Puppy training | 3/3 | 0 | 0 |  |
| [B00SZAHMIU](https://www.amazon.com/dp/B00SZAHMIU) | Puppy Training: How to Housebreak Your Puppy In Just 7 Days | Puppy training | 3/3 | 0 | 0 |  |
| [B0091LQJS6](https://www.amazon.com/dp/B0091LQJS6) | Training the Best Dog Ever: A 5-Week Program Using the Power of Positive Reinforcement | Puppy training | 3/3 | 0 | 1 | [1 · www.nateliason.com](https://www.nateliason.com/notes/training-the-best-dog-ever-larry-kay-dawn-sylvia-stasiewicz) |
| [B001HL9C50](https://www.amazon.com/dp/B001HL9C50) | Before and After Getting Your Puppy: The Positive Approach to Raising a Happy, Healthy, and Well-Behaved Dog | Puppy training | 3/3 | 0 | 0 |  |
| [B08B47K5D9](https://www.amazon.com/dp/B08B47K5D9) | AKC Star Puppy - A Positive Behavioral Approach To Puppy Training | Puppy training | 3/3 | 0 | 0 |  |
| [B000SEFFA8](https://www.amazon.com/dp/B000SEFFA8) | My Smart Puppy (TM): Fun, Effective, and Easy Puppy Training | Puppy training | 3/3 | 0 | 0 |  |
| [B08T6LS8DH](https://www.amazon.com/dp/B08T6LS8DH) | The Ultimate Guide to Dog Training: Puppy Training to Advanced Techniques plus 50 Problem Behaviors Solved! | Puppy training | 3/3 | 0 | 0 |  |
| [B07B2FZHFS](https://www.amazon.com/dp/B07B2FZHFS) | The Puppy Training Handbook: How To Raise The Dog Of Your Dreams | Puppy training | 3/3 | 0 | 0 |  |
| [B0BNW3Y6P8](https://www.amazon.com/dp/B0BNW3Y6P8) | Australian Shepherd Puppy Training: The Complete Guide with the Essential Techniques for Raising and Training Your Aussie without Mistakes | Puppy training | 3/3 | 0 | 0 |  |
| [B09522VK7Y](https://www.amazon.com/dp/B09522VK7Y) | Australian Shepherd puppy training : The Complete Training Manual to Learn How to Rise, House Train, and Live Happily with Your New Furry Friend | Puppy training | 3/3 | 0 | 0 |  |
| [B0BFBZYXMR](https://www.amazon.com/dp/B0BFBZYXMR) | The Complete Puppy Training Manual: Everything You Need to Raise a Happy and Obedient Puppy | Puppy training | 3/3 | 0 | 0 |  |
| [B093Z7KB4R](https://www.amazon.com/dp/B093Z7KB4R) | The Positive Puppy Training Blueprint: An 8 Week Step-By-Step Action Plan To Raise The Perfect Dog Using Proven Loving & Friendly Methods | Puppy training | 3/3 | 0 | 0 |  |
| [B001GXP7PS](https://www.amazon.com/dp/B001GXP7PS) | How to Be Your Dog's Best Friend: A Training Manual for Dog Owners | Puppy training | 3/3 | 0 | 0 |  |
| [B0B59KHJKN](https://www.amazon.com/dp/B0B59KHJKN) | The Do No Harm Dog Training and Behavior Handbook: Featuring the Hierarchy of Dog Needs® | Puppy training | 3/3 | 0 | 0 |  |
| [B005FR0OEA](https://www.amazon.com/dp/B005FR0OEA) | Perfect Puppy in 7 Days: How to Start Your Puppy Off Right | Puppy training | 3/3 | 1 | 0 |  |
| [B015BCX05S](https://www.amazon.com/dp/B015BCX05S) | Zak George's Dog Training Revolution: The Complete Guide to Raising the Perfect Pet with Love | Puppy training | 3/3 | 0 | 0 |  |
| [B002QE3CU8](https://www.amazon.com/dp/B002QE3CU8) | How to Raise the Perfect Dog: Through Puppyhood and Beyond | Puppy training | 3/3 | 1 | 0 |  |
| [B0858753PY](https://www.amazon.com/dp/B0858753PY) | The Art of Training Your Dog: How to Gently Teach Good Behavior Using an E-Collar | Puppy training | 3/3 | 1 | 0 |  |
| [B00DNKY8ZM](https://www.amazon.com/dp/B00DNKY8ZM) | The Power of Positive Dog Training | Puppy training | 3/3 | 1 | 0 |  |
| [B0084FGYWG](https://www.amazon.com/dp/B0084FGYWG) | Puppy Start Right: Foundation Training for the Companion Dog | Puppy training | 3/3 | 0 | 0 |  |
| [B07B7C4F9C](https://www.amazon.com/dp/B07B7C4F9C) | The Bullet Journal Method: Track the Past, Order the Present, Design the Future | Habits and productivity | 3/3 | 17 | 0 |  |
| [B09NJ4LKPR](https://www.amazon.com/dp/B09NJ4LKPR) | The 7 Habits of Highly Effective Families (Fully Revised and Updated): Creating a Nurturing Family in a Turbulent World | Habits and productivity | 3/3 | 0 | 0 |  |
| [B07DBRBP7G](https://www.amazon.com/dp/B07DBRBP7G) | Digital Minimalism: Choosing a Focused Life in a Noisy World | Habits and productivity | 3/3 | 30 | 0 |  |
| [B0030V0PEW](https://www.amazon.com/dp/B0030V0PEW) | The Checklist Manifesto: How to Get Things Right | Habits and productivity | 3/3 | 13 | 2 | [1 · Hacker News](https://news.ycombinator.com/item?id=18834523) · [2 · Hacker News](https://news.ycombinator.com/item?id=19682914) |
| [B00G3L6KOA](https://www.amazon.com/dp/B00G3L6KOA) | The Organized Mind: Thinking Straight in the Age of Information Overload | Habits and productivity | 3/3 | 11 | 0 |  |
| [B077LWZC6Q](https://www.amazon.com/dp/B077LWZC6Q) | Hyperfocus: How to Manage Your Attention in a World of Distraction | Habits and productivity | 3/3 | 12 | 0 |  |
| [B072Q985YX](https://www.amazon.com/dp/B072Q985YX) | When: The Scientific Secrets of Perfect Timing | Habits and productivity | 3/3 | 0 | 1 | [1 · Hacker News](https://news.ycombinator.com/item?id=18372275) |
| [B08FGV64B1](https://www.amazon.com/dp/B08FGV64B1) | Four Thousand Weeks: Time Management for Mortals | Habits and productivity | 3/3 | 21 | 0 |  |
| [B00Z3FRYB0](https://www.amazon.com/dp/B00Z3FRYB0) | Smarter Faster Better: The Transformative Power of Real Productivity | Habits and productivity | 3/3 | 13 | 0 |  |
| [B01F1WZGNC](https://www.amazon.com/dp/B01F1WZGNC) | The Effective Executive: The Definitive Guide to Getting the Right Things Done (Harperbusiness Essentials) | Habits and productivity | 3/3 | 14 | 0 |  |
| [B005ERIRZE](https://www.amazon.com/dp/B005ERIRZE) | The Willpower Instinct: How Self-Control Works, Why It Matters, and What You Can Do to Get More of It | Habits and productivity | 3/3 | 18 | 0 |  |
| [B000FC0SWS](https://www.amazon.com/dp/B000FC0SWS) | The Power of Full Engagement: Managing Energy, Not Time, is the Key to High Performance and Personal Renewal | Habits and productivity | 3/3 | 7 | 0 |  |
| [B08BKSJX1M](https://www.amazon.com/dp/B08BKSJX1M) | A World Without Email: Reimagining Work in an Age of Communication Overload | Habits and productivity | 3/3 | 20 | 0 |  |
| [B07D23CFGR](https://www.amazon.com/dp/B07D23CFGR) | Atomic Habits: An Easy & Proven Way to Build Good Habits & Break Bad Ones | Habits and productivity | 3/3 | 26 | 2 | [1 · jamesclear.com](https://jamesclear.com/atomic-habits-summary) · [2 · jamesclear.com](https://jamesclear.com/atomic-habits/customer) |
| [B0055PGUYU](https://www.amazon.com/dp/B0055PGUYU) | The Power of Habit: Why We Do What We Do in Life and Business | Habits and productivity | 3/3 | 10 | 2 | [1 · Hacker News](https://news.ycombinator.com/item?id=12067463) · [2 · Hacker News](https://news.ycombinator.com/item?id=16697634) |
| [B09LVVN9L3](https://www.amazon.com/dp/B09LVVN9L3) | Building a Second Brain: A Proven Method to Organize Your Digital Life and Unlock Your Creative Potential | Habits and productivity | 3/3 | 6 | 0 |  |
| [B00X47ZVXM](https://www.amazon.com/dp/B00X47ZVXM) | Deep Work: Rules for Focused Success in a Distracted World | Habits and productivity | 3/3 | 20 | 6 | [1 · Hacker News](https://news.ycombinator.com/item?id=13013566) · [2 · Hacker News](https://news.ycombinator.com/item?id=14419546) · [3 · Hacker News](https://news.ycombinator.com/item?id=16017186) · [4 · Hacker News](https://news.ycombinator.com/item?id=19694657) · [5 · Hacker News](https://news.ycombinator.com/item?id=22922130) · [6 · www.nateliason.com](https://www.nateliason.com/notes/deep-work-cal-newport) |
| [B00KWG9M2E](https://www.amazon.com/dp/B00KWG9M2E) | Getting Things Done: The Art of Stress-Free Productivity | Habits and productivity | 3/3 | 8 | 1 | [1 · Hacker News](https://news.ycombinator.com/item?id=18905495) |
| [B00G1J1D28](https://www.amazon.com/dp/B00G1J1D28) | Essentialism: The Disciplined Pursuit of Less | Habits and productivity | 3/3 | 10 | 2 | [1 · Hacker News](https://news.ycombinator.com/item?id=13013566) · [2 · www.nateliason.com](https://www.nateliason.com/notes/lessons-from-essentialism-by) |
| [B00C1BHQXK](https://www.amazon.com/dp/B00C1BHQXK) | The ONE Thing: The Surprisingly Simple Truth About Extraordinary Results | Habits and productivity | 3/3 | 10 | 0 |  |
| [B00FAXNM2A](https://www.amazon.com/dp/B00FAXNM2A) | The Healthy Programmer: Get Fit, Feel Better, and Keep Coding (Pragmatic Programmers) | Software development | 3/3 | 1 | 0 |  |
| [B078Y98RG8](https://www.amazon.com/dp/B078Y98RG8) | The Phoenix Project: A Novel about IT, DevOps, and Helping Your Business Win | Software development | 3/3 | 9 | 1 | [1 · Hacker News](https://news.ycombinator.com/item?id=21714073) |
| [B09WJX22TV](https://www.amazon.com/dp/B09WJX22TV) | Python Crash Course, 3rd Edition: A Hands-On, Project-Based Introduction to Programming | Software development | 3/3 | 2 | 0 |  |
| [B06XPJML5D](https://www.amazon.com/dp/B06XPJML5D) | Designing Data-Intensive Applications: The Big Ideas Behind Reliable, Scalable, and Maintainable Systems | Software development | 3/3 | 8 | 0 |  |
| [B08B3FWYBX](https://www.amazon.com/dp/B08B3FWYBX) | System Design Interview – An insider's guide | Software development | 3/3 | 3 | 0 |  |
| [B001GSTOAM](https://www.amazon.com/dp/B001GSTOAM) | Clean Code: A Handbook of Agile Software Craftsmanship | Software development | 3/3 | 3 | 1 | [1 · Hacker News](https://news.ycombinator.com/item?id=12311163) |
| [B07VRS84D1](https://www.amazon.com/dp/B07VRS84D1) | Pragmatic Programmer, The: Your journey to mastery, 20th Anniversary Edition | Software development | 3/3 | 5 | 0 |  |
| [B00794TAUG](https://www.amazon.com/dp/B00794TAUG) | Domain-Driven Design: Tackling Complexity in the Heart of Software | Software development | 3/3 | 7 | 0 |  |
| [B075LRM681](https://www.amazon.com/dp/B075LRM681) | Clean Architecture: A Craftsman's Guide to Software Structure and Design (Robert C. Martin Series) | Software development | 3/3 | 2 | 0 |  |
| [B07VSXS4NK](https://www.amazon.com/dp/B07VSXS4NK) | Automate the Boring Stuff with Python, 2nd Edition: Practical Programming for Total Beginners | Software development | 3/3 | 1 | 0 |  |
| [B09GG6XKS4](https://www.amazon.com/dp/B09GG6XKS4) | Modern Software Engineering: Doing What Works to Build Better Software Faster | Software development | 3/3 | 1 | 0 |  |
| [B08P3X99QP](https://www.amazon.com/dp/B08P3X99QP) | Head First Design Patterns: Building Extensible and Maintainable Object-Oriented Software | Software development | 3/3 | 0 | 0 |  |
| [B07LCM8RG2](https://www.amazon.com/dp/B07LCM8RG2) | Refactoring: Improving the Design of Existing Code (Addison-Wesley Signature Series (Fowler)) | Software development | 3/3 | 5 | 1 | [1 · Hacker News](https://news.ycombinator.com/item?id=22803862) |
| [B00A32NYYE](https://www.amazon.com/dp/B00A32NYYE) | Pragmatic Thinking and Learning: Refactor Your Wetware (Pragmatic Programmers) | Software development | 3/3 | 3 | 0 |  |
| [B09J2CMJZY](https://www.amazon.com/dp/B09J2CMJZY) | Learning Domain-Driven Design | Software development | 3/3 | 8 | 0 |  |
| [B0859PF5HB](https://www.amazon.com/dp/B0859PF5HB) | Software Engineering at Google: Lessons Learned from Programming Over Time | Software development | 3/3 | 2 | 0 |  |
| [B00B8USS14](https://www.amazon.com/dp/B00B8USS14) | Mythical Man-Month, The: Essays on Software Engineering, Anniversary Edition | Software development | 3/3 | 1 | 0 |  |
| [B09781V6F7](https://www.amazon.com/dp/B09781V6F7) | Grokking Algorithms: An illustrated guide for programmers and other curious people | Software development | 3/3 | 1 | 0 |  |
| [B00JDMPOSY](https://www.amazon.com/dp/B00JDMPOSY) | Code Complete (Developer Best Practices) | Software development | 3/3 | 5 | 0 |  |
| [B005OYHF0A](https://www.amazon.com/dp/B005OYHF0A) | Working Effectively with Legacy Code (Robert C. Martin Series) | Software development | 3/3 | 10 | 2 | [1 · Hacker News](https://news.ycombinator.com/item?id=14297906) · [2 · Hacker News](https://news.ycombinator.com/item?id=16571170) |
