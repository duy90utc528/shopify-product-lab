// Candidate designs. A tag match is a prompt to test demand, never an order or supplier quote.
const rules = [
  [/painting|paint|brush/, 'Đế silicone rửa cọ có rãnh', 'Người vẽ tại nhà', 'So hai cây cọ bám cùng lượng màu nước, một cây dùng cốc, một cây dùng đế rửa.', 'silicone paint brush cleaning pad', '硅胶油画笔清洗垫', 14.9,'pad'],
  [/tubeless|tyres?|tires?/, 'Bộ bơm keo lốp không săm có vạch chia', 'Người tự chăm xe đạp', 'So lượng keo vương trên khay khi rót tay và dùng ống định lượng. Kiểm tra loại van tương thích.', 'tubeless sealant injector kit', '自行车真空胎补胎液注射器', 16.9,'bike'],
  [/storage-method|food-storage|storage-lifetime|packaging|coffee-beans/, 'Kẹp túi có nắp rót và vòng ngày mở', 'Người dùng cà phê hoặc ngũ cốc dạng túi', 'Đong cùng một lượng hạt từ túi mở và túi gắn kẹp. Đếm hạt rơi trên bàn.', 'bag sealing pour spout date clip', '食品袋密封夹倒料嘴日期', 15.9,'clip'],
  [/lens|camera|photography/, 'Túi đựng ống kính có ngăn hút ẩm', 'Người mang máy ảnh đi ngoài trời', 'So cách lấy ống kính và sắp túi sau buổi chụp. Tránh đưa ra cam kết chống ẩm chưa đo.', 'padded lens pouch pocket','镜头保护袋收纳',19.9,'pouch'],
  [/sink|faucet|drain|countertop/, 'Khay hứng nước quanh vòi có rãnh thoát', 'Người phải lau mặt bếp sau khi rửa', 'Quay mặt bàn sau khi rửa tay, đo lượng nước đọng với và không có khay.', 'silicone faucet splash tray','水龙头硅胶沥水垫',17.9,'pad'],
  [/clamps?$|woodworking-clamps/, 'Bộ đệm mềm tháo lắp cho kẹp gỗ', 'Người làm đồ gỗ tại nhà', 'Quay cận bề mặt hai miếng gỗ sau khi dùng kẹp có và không có đệm.', 'soft woodworking clamp pads','木工夹软垫',14.9,'pad'],
  [/dogs?|paws?/, 'Găng lau chân chó bằng sợi chenille', 'Người dắt chó đi dạo sau mưa', 'So vết chân trên nền sáng sau khi dùng khăn thường và găng.', 'chenille dog paw drying mitt','宠物雪尼尔擦脚手套',12.9,'mitt'],
  [/luggage|backpack|packing/, 'Túi chia ngăn sạch và bẩn có khóa kéo', 'Người đi chơi ngắn ngày', 'Cho cả đồ ướt lẫn đồ khô vào hành lý và so thời gian lấy đồ.', 'wet dry travel bag','干湿分离旅行袋',18.9,'pouch']
];
const designs = {
  clean:['Bộ chổi khe hẹp kèm đầu thay','crevice cleaning kit','缝隙清洁刷',14.9,'brush'],
  space:['Túi chia ngăn gập phẳng','foldable organizer','折叠分隔收纳袋',19.9,'pouch'],
  move:['Đai giữ đồ có quai xách','adjustable carrying strap','便携捆绑带',16.9,'pouch'],
  water:['Khay silicone hứng giọt có mép cao','silicone drip tray','硅胶接水盘',19.9,'pad'],
  preserve:['Kẹp miệng túi có vòng ghi ngày','bag clip date indicator','日期密封夹',12.9,'clip'],
  noise:['Miếng đệm giảm rung cho vật nhẹ','vibration damping pad','防震垫',12.9,'pad'],
  fit:['Bộ miếng lót chống trượt cắt theo cỡ','non slip grip liner','防滑垫',13.9,'pad'],
  wear:['Miếng dán bảo vệ bề mặt cắt theo cỡ','surface protection film','防磨贴',14.9,'pad'],
  handling:['Tấm lót tăng độ bám khi cầm','silicone grip pad','硅胶防滑片',12.9,'pad']
};

export function proposal(lead) {
  const rule=rules.find(([pattern])=>pattern.test(lead.tag));
  const d=designs[lead.need];
  if (!rule && (!d || lead.general || /thermostat|refinishing|wiring|heating|pressure|battery|breaker|circuit|engine|plumbing|medical|illness/.test(lead.tag))) return null;
  const [name,audience,demo,query,cn,price,art] = rule ? rule.slice(1) :
    [d[0],'Người gặp vấn đề với '+lead.tag,lead.test,d[1],d[2],d[3],d[4]];
  return {id:'idea-'+lead.site+'-'+lead.tag+'-'+lead.need,name,audience,demo,query,cn,price,art,
    match:rule?'tag':'theme',risk:'Cần đọc bài gốc, xác nhận đúng công dụng và thử mẫu trước khi bán.'};
}
