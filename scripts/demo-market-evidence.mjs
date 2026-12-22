// Replay a historical measurement in memory, even when today's run is cached.
import { readFileSync } from 'node:fs';
import { collectOnce } from './collect-market.mjs';

const feed = JSON.parse(readFileSync(new URL('../examples/market-evidence.json',import.meta.url),'utf8'));
const { day, reports } = await collectOnce({feed, preview:true});
const e = reports[0].evidence;
const money = value => value == null ? '—' : (value/100).toFixed(2);
console.log('OneLab · ' + day + ' · Mỹ · ' + e.query + ' · bản ghi công khai');
console.table(e.series.map(s => ({
  'Chỉ tiêu':s.metric === 'searches' ? 'Lượt tìm kiếm ước tính' : 'Số đơn vị bán ước tính, Amazon Top 50',
  'Tháng cuối':s.end, 'Giá trị':s.last, 'So tháng trước (%)':s.changePct,
  'So 3 tháng trước (%)':s.threeMonths.changePct, 'So đỉnh (%)':s.peakGapPct
})));
console.log('Nguồn trung gian · CNY · chưa có vốn giao đến Mỹ');
console.table(e.suppliers.map(s => ({
  'Sàn':s.site === 'ali1688' ? '1688' : 'Taobao', 'Cỡ':s.variant || '—',
  'Giá':money(s.priceFen), 'Ưu đãi':money(s.promoFen), 'Tối thiểu':s.moq ?? '—',
  'Giao nội địa':money(s.domesticFen), 'Một chiếc kèm phí nội địa':money(s.onePcDomesticFen)
})));
const c = e.competition;
console.log('Cốc rửa chân · USD · dấu gạch ngang là phần chưa có dữ liệu');
console.table(c.offers.map(o => ({
  'Sàn':o.site, 'Mẫu':o.title, 'Hàng':money(o.priceCents), 'Giao':money(o.shippingCents),
  'Tổng':money(o.totalCents), 'So giá':o.benchmark ? 'tham khảo' : o.match === 'other' ? 'khác bộ' : 'thiếu dữ liệu'
})));
if (c.lowestCents != null) console.log('Nếu bán bằng tổng thấp nhất trong mẫu ($' + money(c.lowestCents) +
  '), trần vốn giao ở mức ' + c.maxLandedPct + '% là $' + money(c.landedLimitCents) + '.');
console.log('Tin cùng mẫu đã xác nhận theo ZIP Mỹ',c.offers.filter(x => x.match === 'same').length);
console.log('Cần kiểm tra riêng giả thuyết khay hai vùng. Xem docs/scans/2026-12-22-evidence.md');
