import {channels} from './discover.mjs';

const status = {limited:'chạm giới hạn trang',empty:'không có mục mới',budget:'đã hết lượt',unavailable:'không đọc được',backoff:'tạm dừng theo hạn mức',size_limit:'quá dung lượng',ok:'đã đọc'};
const sources = {trends:'Google Trends Mỹ',recalls:'CPSC Mỹ',campaigns:'Yanko Design · gọi vốn',
  products:'Yanko Design · mới',offers:'DealNews',...channels};
const link = (label,url) => '[' + label + '](' + url + ')';
const cell = (w,n) => {
  if (!w.covered.every(d=>d===n)) return 'thiếu ngày (' + w.covered.join(' / ') + ')';
  return w.prior + ' → ' + w.current + (w.pct==null ? '' : ' ('+(w.pct>0?'+':'')+w.pct+'%)');
};

export function markdown(r) {
  const out = [
    '# OneLab · Bản tin ' + r.day,
    '',
    '**' + r.leads.length + ' nhóm cần đọc thêm · ' + r.eligible + ' sản phẩm đủ điều kiện kiểm mẫu**',
    '',
    'Dữ liệu diễn đàn đến hết ' + r.through + ' theo giờ Việt Nam. Lượt này nhận ' + r.questions +
      ' câu hỏi sau lọc từ Stack Exchange. Lịch sử 90 ngày có ' + r.recent + ' câu khớp dấu hiệu khó khăn. Vị trí người hỏi chưa xác định.',
    '',
    '## Sản phẩm để thử nội dung organic', '',
    'Giá dưới đây là giả thuyết. Kiểm tra bài gốc và mẫu thật trước khi nhận đơn. [Mở ứng dụng OneLab](https://onelab-test-lab-528.kh-ng-gian-l-6864.chatgpt.site)', '',
    ...r.leads.filter(l=>l.product).map(l=>'- **'+l.product.name+'** · $'+l.product.price.toFixed(2)+' · '+l.product.demo),
    '', '## Nhu cầu lặp lại',
    '',
    '| Hoạt động và thẻ | Dấu hiệu | 7 ngày | 30 ngày | 90 ngày |',
    '|---|---|---:|---:|---:|'
  ];
  for (const l of r.leads) out.push('| '+channels[l.site]+' · '+l.tag+' | '+l.label+' | '+
    [7,30,90].map(n=>cell(l.windows[n],n)).join(' | ')+' |');
  if (!r.leads.length) out.push('| Chưa đủ hai câu hỏi cùng nhóm | — | — | — | — |');
  out.push('', 'Mỗi ô so số bài kỳ trước với kỳ gần nhất. Chỉ hiện tỷ lệ khi đủ ngày và có ít nhất 3 bài kỳ trước. Một câu hỏi có thể thuộc nhiều nhóm. Số bài không cho biết doanh số hay mức tăng tìm kiếm tại Mỹ.');
  for (const [i,l] of r.leads.entries()) {
    const q=encodeURIComponent(l.product?.query || l.query), cn=encodeURIComponent(l.product?.cn || l.chinaQuery), c=l.context;
    out.push('', '### '+(i+1)+'. '+channels[l.site]+' · '+l.tag+' · '+l.label,
      '', l.test + (l.general ? ' Thẻ này rất rộng, cần kiểm tra các câu hỏi có nói về cùng tình huống hay không.' : ''),
      '', 'Có '+l.friction+' tiêu đề với từ ngữ chỉ trở ngại trong 90 ngày.' +
      (l.related.length ? ' Thẻ đi kèm gồm '+l.related.join(', ')+'.' : ''),
      '', '**Stack Exchange** · '+l.evidence.map((e,j)=>link((j+1)+' · '+e.date,e.url)).join(' · '),
      '', 'Trùng từ trong mẫu mới nhất · Trends Mỹ '+c.trends+' · thu hồi CPSC '+c.recalls+' · Kickstarter '+c.projects.length+
        ' · DealNews '+c.offers+'.'+ (c.recalls ? ' Kiểm tra cảnh báo trước khi tiếp tục.' : ''),
      '', '**Tra cứu thêm** · '+[
        link('Google Trends','https://trends.google.com/trends/explore?geo=US&date=today%2012-m&q='+q),
        link('Amazon','https://www.amazon.com/s?k='+q),link('Walmart','https://www.walmart.com/search?q='+q),
        link('Temu','https://www.temu.com/search_result.html?search_key='+q),link('TikTok Shop','https://shop.tiktok.com/us/search?q='+q),
        link('1688','https://s.1688.com/selloffer/offer_search.htm?keywords='+cn),
        link('Taobao','https://s.taobao.com/search?q='+cn)
      ].join(' · '));
    if (c.prices.length) out.push('', 'Giá tham khảo từ tiêu đề DealNews, chưa có phí giao hoặc xác nhận mẫu · '+
      c.prices.map(p=>p.site+' $'+(p.cents/100).toFixed(2)).join(' · '));
  }
  out.push('', '## Đối chiếu nguồn thương mại', '',
    'Tin ưu đãi do [DealNews](https://www.dealnews.com/) tổng hợp. Chỉ đếm tin nhắc rõ một sàn, giá đơn không mơ hồ. Chưa so được cùng mẫu, tồn kho, phí và ngày giao theo ZIP Mỹ.',
    '', '| Sàn | Tin nhắc tên | Tin có giá đơn |', '|---|---:|---:|');
  for (const [name,m] of Object.entries(r.markets)) out.push('| '+name+' | '+m.mentions+' | '+m.priced+' |');
  out.push('', 'Các liên kết tra cứu ở trên chỉ mở trang tìm kiếm. Chưa xác nhận giá nhập, MOQ, vốn giao tới Mỹ hay lợi nhuận. Không có dữ liệu trực tiếp từ Reddit, Facebook, TikTok, 1688 hoặc Taobao trong lượt GitHub này.');
  if (r.campaigns.length) out.push('', 'Dự án được [Yanko Design](https://www.yankodesign.com/tag/crowdfunding/) nhắc đến. Cần kiểm tra ngày ra mắt và trạng thái gọi vốn.',
    '', ...r.campaigns.slice(0,5).map(p=>'- '+link(p.split('/')[1],'https://www.kickstarter.com/projects/'+p)));
  out.push('', '## Độ phủ lượt chạy', '',
    'Đã chạy '+r.activeDays+' ngày trong 30 ngày gần nhất · '+r.requests+' yêu cầu dữ liệu công khai · không gọi API tính phí.',
    '', '| Nguồn | Mục nhận | Trạng thái | Từ ngày |','|---|---:|---|---|');
  for (const [site,s] of Object.entries(r.sources)) out.push('| '+sources[site]+' | '+s.count+' | '+
    (status[s.status]||s.status)+' | '+(s.since||'—')+' |');
  out.push('', '[Stack Exchange](https://stackexchange.com/) · [Google Trends](https://trends.google.com/trending?geo=US) · [CPSC](https://www.cpsc.gov/Recalls) · [Yanko Design](https://www.yankodesign.com/) · [DealNews](https://www.dealnews.com/)',
    '', '[Kết quả JSON](latest.json) · [Lịch sử](history.json) · [Cách tính](https://github.com/duy90utc528/shopify-product-lab/blob/main/docs/ONELAB-FREE.md) · [Nhật ký chạy](https://github.com/duy90utc528/shopify-product-lab/actions/workflows/onelab-free.yml)','');
  return out.join('\n');
}
