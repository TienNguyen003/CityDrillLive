import type { DetectiveCaseRecord, DetectiveGateTask } from "./types.js";

type Q = [prompt: string, options: string[], correctIndex: number];
type Chapter = { q?: Q; links?: string[]; say: string; task?: DetectiveGateTask; transition?: any };
type Config = { chapters: Chapter[]; excerpts: Record<string, string> };

const CONFIG: Record<string, Config> = {
  "case-001": {
    chapters: [
      {
        say: "Đọc kỹ hiện trường trước khi tin vào bốn chữ khóa kín.",
        q: ["Chỉ riêng việc cửa khóa trái đã đủ kết luận không có ai can thiệp chưa?", ["Đủ rồi.", "Chưa đủ.", "Cửa khóa không liên quan."], 1],
        task: {
          id: "c1_task_audit",
          type: "audit_stamps",
          stage: 1,
          speaker: "Điều tra viên",
          speakerRole: "Phụ trách vụ án",
          title: "NHẬN ĐỊNH",
          subtitle: "Rà soát hiện trường phòng làm việc tầng 2",
          hint: "Đối chiếu ảnh hiện trường d2 với mục IV–VI của biên bản d1. Chi tiết nào hồ sơ ghi 'chưa xác định' thì phải đóng dấu CHƯA ĐỦ CĂN CỨ.",
          penalty: 60,
          options: [
            { id: "n1", label: "Vết xước nhỏ ở mép phải lỗ chìa có từ trước khi thợ khóa mở cửa." },
            { id: "n2", label: "Núm vặn mặt trong bị gãy và lõi khóa rơi ra khi thợ khóa mở cửa." },
            { id: "n3", label: "Khăn ướt chặn khe cửa chắc chắn là chiếc khăn tắm trong phòng." },
            { id: "n4", label: "Két sắt đã bị ai đó cài lại mật mã mới." },
          ],
          answer: { n1: "proven", n2: "proven", n3: "unknown", n4: "refuted" },
        },
      },
      {
        say: "Đối chiếu camera và lời khai.",
        q: ["Ai có mâu thuẫn lớn nhất giữa lời khai và dữ liệu camera/cổng?", ["Lâm Quang Huy", "Trần Mai Anh", "Ngô Văn Khôi", "Phạm Thu Hà"], 2],
        task: {
          id: "c2_task_pair",
          type: "contradiction_pair",
          stage: 2,
          speaker: "Điều tra viên",
          speakerRole: "Phụ trách vụ án",
          title: "Hai văn bản nào cho thấy lời giải thích của Khôi về chiếc cặp để lại trong phòng tự mâu thuẫn?",
          subtitle: "Đối chiếu lời khai ban đầu với lời khai bổ sung của Ngô Văn Khôi.",
          hint: "Đọc kỹ câu trả lời về chiếc cặp còn trong phòng làm việc ở lời khai d5 và lời khai bổ sung d11.",
          penalty: 75,
          badge: "LỜI KHAI",
          options: [
            { id: "d4", label: "Trích xuất camera cổng", docId: "d4", code: "C01-TL04" },
            { id: "d5", label: "Lời khai của Khôi", docId: "d5", code: "C01-TL05" },
            { id: "d6", label: "Tin nhắn phục hồi", docId: "d6", code: "C01-TL06" },
            { id: "d10", label: "Khám nghiệm tử thi chi tiết", docId: "d10", code: "C01-TL10" },
            { id: "d11", label: "Lời khai bổ sung / đối chất ngắn", docId: "d11", code: "C01-TL11" },
          ],
          answer: ["d5", "d11"],
        },
        transition: {
          timeLabel: "SÁNG 15/11/2025 · BIỆT THỰ SỐ 14, ĐƯỜNG ĐỐC THÔNG, ĐÀ LẠT",
          title: "HIỆN TRƯỜNG KHÔNG TỰ NÓI DỐI",
          narrative: "Những gì ghi nhận ở phòng làm việc cho thấy đây không phải một căn phòng khóa kín hoàn hảo. Có dấu xử lý ở khe cửa, vết xước ở ổ khóa và những dữ kiện hiện trường chưa khớp với giả thuyết tai nạn đơn thuần.",
          highlight: "Cửa khóa trái từ bên trong chưa đủ để kết luận không có ai can thiệp.",
          nextLead: "Bước sang chặng mới, tập trung vào camera cổng và lời khai của những người có chìa khóa, có mặt ở biệt thự đêm đó.",
          explain: "Chặng 1: Cửa khóa trái không đồng nghĩa không có can thiệp. Ảnh/biên bản hiện trường cho thấy có vết xước cũ ở mép phải lỗ chìa (d2) và dấu vân tay trên núm vặn chỉ ghi nhận của nạn nhân (d1/d2). Vị trí/hiện trạng khăn ở chân cửa là dữ kiện có thật trong hồ sơ, nhưng nguồn gốc sợi vải kẹt ở bản lề chưa được xác định trùng khăn tắm; két sắt vẫn ở mã cũ nên không có căn cứ nói đã bị cài mã mới.",
          backgroundImage: "/img/case1/transition-c2.png",
        },
      },
      {
        say: "Tiền luôn để lại dấu vết. Xem ai nói dối về khoản chênh 300 triệu.",
        q: ["M.H trong hồ sơ tiền cổ vật là ai?", ["Lâm Quang Huy", "Trương Minh Hải", "Vũ Thị Ngọc", "Trần Mai Anh"], 1],
        task: {
          id: "c3_task_testimony",
          type: "two_testimonies",
          stage: 3,
          speaker: "Điều tra viên",
          speakerRole: "Phụ trách vụ án",
          title: "Hai ghi chép nào cho thấy khoản chênh 300 triệu đã bị phát hiện và Khôi lo bị đổi mã két?",
          subtitle: "Đối chiếu ghi chú của ông Đức với mảnh ghi tay thu trong cặp tài liệu của Khôi.",
          hint: "Một ghi chú viết tay của ông Đức nằm trên hóa đơn d12; một mảnh ghi tay trong cặp của Khôi (d13) nhắc đến 'Nếu đổi mã két thì xong'.",
          penalty: 75,
          badge: "CHỨNG TỪ",
          options: [
            { id: "t1", label: "Chủ cửa hàng nói bán thật: 180.000.000 VNĐ. Chênh lệch: 300.000.000 VNĐ... Nếu không giải trình rõ: báo công an sáng 15/11.", personId: "lam-quang-duc", personName: "Lâm Quang Đức", role: "Nạn nhân (ghi chú tay trên hóa đơn)" },
            { id: "t2", label: "Đợt men ngọc: lấy 300tr... Nếu đổi mã két thì xong.", personId: "ngo-van-khoi", personName: "Ngô Văn Khôi", role: "Trợ lý riêng (mảnh ghi tay)" },
            { id: "t3", label: "Nếu ổng mở két thì mày chết. Thu xếp đi.", personId: "truong-minh-hai", personName: "Trương Minh Hải", role: "Đối tác cổ vật (tin nhắn)" },
            { id: "t4", label: "Tôi chỉ làm ăn với Khôi, không biết chuyện trong nhà ông Đức.", personId: "truong-minh-hai", personName: "Trương Minh Hải", role: "Đối tác cổ vật" },
          ],
          answer: ["t1", "t2"],
        },
        transition: {
          timeLabel: "CHIỀU 15/11/2025 · PHÒNG HỌP HỒ SƠ",
          title: "LỜI KHAI BẮT ĐẦU RẠN NỨT",
          narrative: "Dữ liệu camera và lời khai đã cho thấy một người rời phòng muộn hơn khai báo, tay không cầm cặp nhưng cặp vẫn ở lại hiện trường. Những mảnh ghép bắt đầu chỉ về cùng một hướng.",
          highlight: "Mâu thuẫn lớn nhất nằm ở lời Khôi về chiếc cặp để lại trong phòng làm việc.",
          nextLead: "Lần theo dòng tiền cổ vật để thấy ai bị đẩy vào thế không còn đường lùi.",
          explain: "Chặng 2: Camera (d4) ghi Khôi vào 20:55, ra 21:28 tay không cầm cặp. Lời khai d5 nói để cặp lại theo yêu cầu của ông Đức, nhưng lời khai bổ sung d11 lại nói 'có thể tôi để quên cặp trong lúc vội'. Hai lời khai này mâu thuẫn trực tiếp với nhau.",
          backgroundImage: "/img/case1/transition-c3.png",
        },
      },
      {
        say: "Chất an thần trong cặn trà không tự xuất hiện. So giờ mua thuốc với giờ gặp nạn nhân.",
        q: ["Mốc mua thuốc an thần ở nhà thuốc Hòa Bình là khi nào?", ["18:36 ngày 14/11", "20:55 ngày 14/11", "07:05 ngày 15/11"], 0],
        task: {
          id: "c4_task_mcq",
          type: "mcq",
          stage: 4,
          speaker: "Điều tra viên",
          speakerRole: "Phụ trách vụ án",
          title: "Chi tiết nào khớp với hồ sơ mua thuốc an thần và hồ sơ hiện trường?",
          subtitle: "Đối chiếu hóa đơn/camera nhà thuốc với thời điểm Khôi gặp ông Đức và kết quả pháp y sơ bộ.",
          hint: "Hóa đơn d15 ghi 18:36 ngày 14/11; camera d17 không đủ để nhận dạng; pháp y d10 chỉ nêu dấu hiệu thuốc an thần nồng độ thấp (chờ kết luận chính thức).",
          penalty: 75,
          options: [
            { id: "o0", label: "Hóa đơn nhà thuốc ghi mua doxylamine 25mg lúc 18:36 ngày 14/11, trước cuộc gặp giữa Khôi và ông Đức tối hôm đó." },
            { id: "o1", label: "Camera nhà thuốc đã xác định rõ ràng người mua thuốc là Ngô Văn Khôi." },
            { id: "o2", label: "Kết quả pháp y sơ bộ đã kết luận chính thức nạn nhân bị đầu độc bằng thuốc an thần." },
            { id: "o3", label: "Thuốc an thần được mua sau 21:30 nên không thể liên quan đến cặn trà trong phòng." },
          ],
          answer: "o0",
        },
        transition: {
          timeLabel: "TỐI 15/11/2025 · PHÒNG HỒ SƠ",
          title: "MỘT ĐÊM DUY NHẤT ĐỂ BỊT ĐẦU MỐI",
          narrative: "Hóa đơn cổ vật, ghi chép tay và tin nhắn cho thấy ông Đức đã chạm tới khoản chênh 300 triệu và định đổi mã két, báo công an sáng hôm sau. Khôi là người có cả động cơ lẫn quyền tiếp cận phòng làm việc.",
          highlight: "Người mua thuốc an thần che mặt ở nhà thuốc, còn Khôi là người có mặt trong phòng ông Đức trước khi nạn nhân tử vong.",
          nextLead: "Ghép pháp y, mốc mua thuốc và chuỗi hành vi cuối cùng để chốt hồ sơ.",
          explain: "Chặng 3: D12 ghi ông Đức phát hiện chênh 300 triệu và đe báo công an sáng 15/11. D13 (ghi tay trong cặp Khôi) có dòng 'Nếu đổi mã két thì xong'. D14 cho thấy M.H thúc Khôi 'thu xếp đi', nhưng M.H không có bằng chứng có mặt tại Đà Lạt.",
          backgroundImage: "/img/case1/transition-c2.png",
        },
      },
      {
        say: "Đủ hồ sơ thì lập báo cáo.",
        transition: {
          timeLabel: "ĐÊM 15/11/2025 · PHÒNG HỌP HỒ SƠ",
          title: "ĐỦ MẢNH GHÉP ĐỂ KẾT LUẬN",
          narrative: "Dấu vết hiện trường, camera, lời khai mâu thuẫn, dòng tiền cổ vật và mốc mua thuốc đều hội tụ về một chuỗi hành vi có thể chứng minh.",
          highlight: "Không có một chứng cứ đơn lẻ nào tự kết tội; nhưng chuỗi chứng cứ khép lại quanh Ngô Văn Khôi.",
          nextLead: "Viết báo cáo kết luận: ai, động cơ gì, và cơ chế gây án.",
          explain: "Chặng 4: D15 ghi mua doxylamine 18:36 ngày 14/11; d17 cho thấy người mua che mặt (chưa nhận dạng chắc chắn). D10 ghi dấu hiệu thuốc an thần nồng độ thấp (chờ kết luận chính thức) và ngạt CO. Chuỗi cơ hội rõ nhất thuộc về Khôi (d4/d5/d11), còn M.H/Ngọc/Hà/Huy/Mai Anh không có bằng chứng hiện diện tại phòng lúc gây án.",
          backgroundImage: "/img/case1/transition-c3.png",
        },
      },
    ],
    excerpts: {
      e1: "Lò sưởi gas trong phòng vẫn bật ở mức nhỏ khi lực lượng cứu hộ vào.",
      e2: "Cạnh tay phải nạn nhân là một tách trà sứ còn khoảng một phần ba.",
      e3: "Một chiếc khăn ướt (khăn tắm trắng, gấp dọc) nằm sát chân cửa phía trong, lấp kín khe hở dưới cửa.",
      e4: "Hướng vết xước phù hợp với đầu chìa trượt khi tra chìa vội vào ổ từ phía ngoài.",
      e5: "Đổi mã két sắt tối nay",
      e6: "thiếu 300 triệu",
      e7: "Khôi ra khỏi phòng làm việc, đóng cửa, tay không cầm cặp, đi nhanh xuống cầu thang.",
      e8: "Không ghi nhận ai ra vào cổng sau 21:28 cho đến 07:00 sáng hôm sau.",
      e9: "Ông ấy bảo sẽ tự khóa cửa như mọi khi.",
      e10: "Khóa trái không phải vấn đề nếu anh còn chìa dự phòng.",
      e11: "Nếu đổi mã két thì xong",
      e12: "Viên an thần doxylamine 25mg (vỉ 10 viên) x1  45.000đ",
      e13: "18:36:12 - Một nam giới đội mũ lưỡi trai, khẩu trang y tế, áo khoác tối màu vào quầy.",
    },
  },
  "case-003": {
    chapters: [
      {
        say: "Bắt đầu từ bàn tiệc và kết quả xét nghiệm.",
        q: ["Kết quả xét nghiệm cho thấy điều gì cần truy tiếp?", ["Ngộ độc cồn.", "Một lượng insulin tổng hợp bất thường.", "Không có gì lạ."], 1],
        task: {
          id: "c1_task_audit",
          type: "audit_stamps",
          stage: 1,
          speaker: "Điều tra viên",
          speakerRole: "Phụ trách vụ án",
          title: "NHẬN ĐỊNH",
          subtitle: "Rà soát sơ đồ bàn tiệc và phiếu kết quả xét nghiệm ban đầu",
          hint: "Đọc phiếu kết quả xét nghiệm d2: mục II ghi rõ phát hiện gì và chưa kết luận điều gì.",
          penalty: 60,
          options: [
            { id: "n1", label: "Ly nước cam của Nam có ký hiệu chữ N ở đáy ly." },
            { id: "n2", label: "Kết quả xét nghiệm ban đầu phát hiện cồn độc trong máu nạn nhân." },
            { id: "n3", label: "Kết quả xét nghiệm ban đầu cho thấy dư lượng insulin tổng hợp cao bất thường." },
            { id: "n4", label: "Kết quả xét nghiệm ban đầu đã xác định chính xác người bỏ insulin vào ly." },
          ],
          answer: { n1: "proven", n2: "refuted", n3: "proven", n4: "unknown" },
        },
      },
      {
        say: "Ai có lý do, ai có cơ hội?",
        q: ["Ai vừa có động cơ và cơ hội tiếp cận ly của Nam?", ["Đặng Minh Tú", "Trịnh Quốc Vinh", "Lý Bích Ngọc", "Phùng Anh Dũng"], 0],
        task: {
          id: "c2_task_lineup",
          type: "suspect_lineup",
          stage: 2,
          speaker: "Điều tra viên",
          speakerRole: "Phụ trách vụ án",
          title: "Ai vừa có cơ hội tiếp cận khay nước vừa giữ hộp kim tiêm insulin bút?",
          subtitle: "Đối chiếu camera phòng VIP, biên bản thu giữ túi xách và lời khai.",
          hint: "Camera 19:43 ghi Tú đi vòng ra sau lưng Nam, tay chạm khu vực khay nước; biên bản thu giữ ghi hộp kim tiêm insulin bút trong túi xách của Tú.",
          penalty: 75,
          options: [
            { id: "s1", label: "Trịnh Quốc Vinh", image: "/img/case3/Trịnh Quốc Vinh.png", description: "Đối tác kinh doanh" },
            { id: "s2", label: "Lý Bích Ngọc", image: "/img/case3/Lý Bích Ngọc.png", description: "Vợ nạn nhân" },
            { id: "s3", label: "Đặng Minh Tú", image: "/img/case3/Đặng Minh Tú.png", description: "Trợ lý cá nhân" },
            { id: "s4", label: "Phùng Anh Dũng", image: "/img/case3/Phùng Anh Dũng.png", description: "Phục vụ phòng riêng" },
          ],
          answer: "s3",
        },
        transition: {
          timeLabel: "TỐI 18/01/2026 · PHÒNG VIP, NHÀ HÀNG SEN ĐÊM",
          title: "LY NƯỚC KHÔNG CHỈ LÀ LY NƯỚC",
          narrative: "Sơ đồ bàn tiệc và kết quả xét nghiệm ban đầu cho thấy nguồn nguy hiểm nhiều khả năng nằm ở đồ uống của nạn nhân, không phải cồn độc hay biến cố tự nhiên.",
          highlight: "Insulin tổng hợp cao bất thường trong mẫu xét nghiệm là dấu hiệu phải truy tiếp ngay.",
          nextLead: "Đối chiếu động cơ, cơ hội tiếp cận khay nước và vật chứng thu giữ để khoanh vùng nghi phạm.",
          explain: "Chặng 1: Phiếu d2 ghi insulin tổng hợp cao bất thường, không phát hiện cồn độc; sơ đồ d1 cho thấy ly Nam có ký hiệu N. Chưa có căn cứ xác định ai bỏ insulin vào ly ở giai đoạn này.",
          backgroundImage: "/img/case3/transition-c2.png",
        },
      },
      {
        say: "Tìm khoảnh khắc ly bị động vào.",
        q: ["Khoảnh khắc đáng ngờ nhất với ly đồ uống là gì?", ["Tú đi vòng ra sau lưng Nam, tay chạm khu vực khay nước", "Nam tự rót thêm nước", "Dũng chỉ bưng đồ ăn vào"], 0],
        task: {
          id: "c3_task_mcq",
          type: "mcq",
          stage: 3,
          speaker: "Điều tra viên",
          speakerRole: "Phụ trách vụ án",
          title: "Chi tiết nào trong lời khai nhân viên phục vụ cho thấy Tú đã trực tiếp tác động vào khay nước?",
          subtitle: "Trích lời khai của Lưu Mỹ Duyên tại phòng VIP.",
          hint: "Lời khai d6 ghi lại câu nói của Tú về ly có chữ N và hành động tiếp theo của Tú.",
          penalty: 65,
          options: [
            { id: "o0", label: "Tú nói “ly của anh Nam có chữ N” rồi tự tay xoay khay giúp tôi." },
            { id: "o1", label: "Tú chỉ ngồi yên và không nhìn về phía khay đồ uống." },
            { id: "o2", label: "Tú bảo nhân viên đổi toàn bộ ly trên bàn." },
            { id: "o3", label: "Tú rời phòng VIP trước khi đồ uống được mang ra." },
          ],
          answer: "o0",
        },
        transition: {
          timeLabel: "22:10 18/01/2026 · KHU VỰC PHỤC VỤ NHÀ HÀNG SEN ĐÊM",
          title: "CƠ HỘI VÀ ĐỘNG CƠ GIAO NHAU",
          narrative: "Camera cho thấy Tú có cơ hội tiếp cận khay nước đúng thời điểm nhạy cảm. Hồ sơ thu giữ cũng cho thấy Tú mang vật có thể liên quan đến insulin.",
          highlight: "Tú vừa có cơ hội chạm khay nước, vừa có động cơ từ mâu thuẫn công việc với nạn nhân.",
          nextLead: "Cần khóa khoảnh khắc thao tác trên khay nước bằng lời khai trực tiếp tại bàn.",
          explain: "Chặng 2: Camera d3 lúc 19:43 ghi Tú đi vòng ra sau lưng Nam, tay chạm khu vực khay nước. Biên bản d4 ghi thu hộp kim tiêm insulin bút trong túi xách của Tú. Email d5 cho thấy Nam định báo công an sau sinh nhật, tạo động cơ rõ ràng.",
          backgroundImage: "/img/case3/transition-c3.png",
        },
      },
      {
        say: "Hóa đơn bàn VIP xác nhận ly nước cam đánh dấu N, nhưng ai là người có cơ hội chạm khay?",
        q: ["Chi tiết nào củng cố việc Tú tác động vào khay nước?", ["Quản lý ca xác nhận nhân viên phục vụ báo Tú hỏi ly anh Nam rồi tự chỉnh khay", "Tú ở bãi xe suốt buổi tiệc", "Không có hóa đơn bàn VIP"], 0],
        task: {
          id: "c4_task_mcq",
          type: "mcq",
          stage: 4,
          speaker: "Điều tra viên",
          speakerRole: "Phụ trách vụ án",
          title: "Chi tiết nào khớp với chuỗi bằng chứng ở khay nước bàn VIP?",
          subtitle: "Đối chiếu hóa đơn bàn VIP, lời khai quản lý ca và lời khai phục vụ.",
          hint: "D11 có ghi chú ly nước cam đánh dấu N; D12 cho biết nhân viên phục vụ báo lại việc Tú hỏi ly của anh Nam rồi tự chỉnh khay.",
          penalty: 65,
          options: [
            { id: "o0", label: "Hóa đơn VIP có ly nước cam đánh dấu N và quản lý ca xác nhận Tú hỏi ly của anh Nam rồi tự chỉnh khay." },
            { id: "o1", label: "Hóa đơn cho thấy không có ly nước cam nào trong bàn VIP." },
            { id: "o2", label: "Quản lý ca xác nhận Vinh là người chỉnh khay nước." },
            { id: "o3", label: "Không có nhân chứng nào nhắc đến việc Tú chạm khay nước." },
          ],
          answer: "o0",
        },
        transition: {
          timeLabel: "23:00 18/01/2026 · SẢNH NHÀ HÀNG SEN ĐÊM",
          title: "CHUỖI CHỨNG CỨ KHÉP LẠI",
          narrative: "Hóa đơn, sơ đồ bàn và lời khai phục vụ/quản lý ca đều chỉ cùng một hành vi: Tú chủ động chạm vào khay nước và xác định ly của Nam.",
          highlight: "Ly nước cam đánh dấu N không chỉ nằm trên sơ đồ mà còn có trên hóa đơn bàn VIP.",
          nextLead: "Rà vật chứng mang theo người và đường di chuyển trước khi vào tiệc.",
          explain: "Chặng 3: D11 ghi hóa đơn có ly nước cam đánh dấu N. D12 (quản lý ca) xác nhận nhân viên phục vụ báo Tú hỏi ly anh Nam rồi tự chỉnh khay. D6 đã ghi Tú tự tay xoay khay.",
          backgroundImage: "/img/case3/transition-c3.png",
        },
      },
      {
        say: "Đủ hồ sơ thì lập báo cáo.",
        transition: {
          timeLabel: "00:10 19/01/2026 · PHÒNG HỌP HỒ SƠ",
          title: "TÚI XÁCH VÀ MẢNH GHÉP CUỐI",
          narrative: "Camera bãi xe cho thấy Tú đến sớm với túi xách nhỏ. Biên bản thu giữ và lời khai cho thấy đây là mảnh ghép phù hợp với phương tiện gây án.",
          highlight: "Tú vừa có cơ hội, động cơ, vừa có vật chứng phù hợp với cơ chế đầu độc insulin.",
          nextLead: "Lập kết luận cuối cùng.",
          explain: "Chặng 4: D13 ghi Tú mang túi xách nhỏ từ bãi xe lúc 18:42. D4 đã ghi thu hộp kim tiêm insulin bút trong túi Tú. Chuỗi hành vi khớp với d3/d6/d11/d12.",
          backgroundImage: "/img/case3/transition-c2.png",
        },
      },
    ],
    excerpts: {
      e1: "có ký hiệu đáy chữ N",
      e2: "dư lượng insulin tổng hợp cao bất thường",
      e3: "tiền sử tiểu đường type 2",
      e4: "đi vòng ra sau lưng Nam",
      e5: "đặt nhầm vị trí rồi chỉnh lại theo lời Tú",
      e6: "hộp kim tiêm insulin bút",
      e7: "tôi sẽ báo công an sau sinh nhật",
      e8: "tự tay xoay khay giúp tôi",
    },
  },
  "case-004": {
    chapters: [
      { say: "Khóa phòng nhưng không có dấu phá khóa.", q: ["Log thẻ từ cho thấy điều gì quan trọng?", ["Khách sạn bị cúp điện.", "Có một lượt mở cửa bằng thẻ master (lễ tân).", "Cửa không bao giờ được mở."], 1],
        task: { id:"c1_task_mcq", type:"mcq", stage:1, speaker:"Điều tra viên", speakerRole:"Phụ trách vụ án", title:"Chi tiết nào trong nhật ký thẻ từ cho thấy có người khác ngoài Khánh có thể mở phòng 307?", subtitle:"Đọc log thẻ từ phòng 307 đêm 21/02.", hint:"D2 ghi rõ 19:55 - Mở cửa bằng thẻ master (lễ tân).", penalty:60, options:[{id:"o0",label:"19:05 - Mở cửa bằng thẻ phòng (Khánh)."},{id:"o1",label:"19:55 - Mở cửa bằng thẻ master (lễ tân)."},{id:"o2",label:"23:10 - Mở cửa bằng thẻ phòng (Khánh)."},{id:"o3",label:"23:18 - Mở từ trong bằng tay nắm."}], answer:"o1" } },
      { say: "So camera hành lang với camera bãi xe.", q: ["Ai là người khớp với dấu vết quay lại phòng 307?", ["Phạm Đức Tài (tài xế)", "Hà Mỹ Linh (lễ tân)", "Nguyễn Thế Sơn", "Lê Hồng Nhung"], 0],
        task: { id:"c2_task_lineup", type:"suspect_lineup", stage:2, speaker:"Điều tra viên", speakerRole:"Phụ trách vụ án", title:"Ai khớp với người mặc áo hoodie đen vào phòng 307 lúc 23:08?", subtitle:"Đối chiếu camera hành lang tầng 3 với camera bãi xe khách sạn.", hint:"Camera bãi xe ghi Tài bước khỏi xe lúc 23:02 trong bộ áo hoodie đen và quay lại xe lúc 23:25 không còn áo.", penalty:75, options:[{id:"s1",label:"Nguyễn Thế Sơn",image:"/img/case4/Nguyễn Thế Sơn.png",description:"Giám đốc công ty xây dựng"},{id:"s2",label:"Hà Mỹ Linh",image:"/img/case4/Hà Mỹ Linh.png",description:"Lễ tân ca tối"},{id:"s3",label:"Phạm Đức Tài",image:"/img/case4/Phạm Đức Tài.png",description:"Tài xế của Sơn"},{id:"s4",label:"Lê Hồng Nhung",image:"/img/case4/Lê Hồng Nhung.png",description:"PR đối ngoại"}], answer:"s3" },
        transition:{ timeLabel:"00:40 22/02/2026 · HÀNH LANG TẦNG 3, KHÁCH SẠN MINH HÀ", title:"PHÒNG KHÔNG TỰ MỞ", narrative:"Log thẻ từ cho thấy phòng 307 không chỉ mở bởi chủ phòng. Có một lượt thẻ master hợp lệ lúc 19:55 và một lượt mở bằng thẻ phòng lúc 23:10 trước khi cửa mở từ trong.", highlight:"Có lượt mở cửa bằng thẻ master (lễ tân) lúc 19:55, không phải chỉ Khánh tự mở.", nextLead:"Ghép camera hành lang với bãi xe để xác định người mặc hoodie đen quay lại phòng 307.", explain:"Chặng 1: Log d2 cho thấy 19:05 Khánh mở bằng thẻ phòng, 19:55 mở bằng thẻ master (lễ tân), 23:10 mở bằng thẻ phòng, 23:18 mở từ trong bằng tay nắm. Vì vậy không thể kết luận chỉ Khánh mở cửa.", backgroundImage:"/img/case4/transition-c2.png" } },
      { say: "Nạn nhân còn để lại điều gì?", q: ["Manh mối nào cho thấy nạn nhân nhận ra thủ phạm?", ["Bản nháp/tin nhắn: 'là tài xế của...'", "Hóa đơn minibar", "Khăn tắm ướt"], 0],
        task: { id:"c3_task_mcq", type:"mcq", stage:3, speaker:"Điều tra viên", speakerRole:"Phụ trách vụ án", title:"Tin nhắn từ số lạ đã xưng danh thế nào để thuyết phục Khánh mở cửa?", subtitle:"Trích xuất tin nhắn từ điện thoại nạn nhân.", hint:"Đọc nội dung tin nhắn từ số lạ trong tài liệu d6.", penalty:60, options:[{id:"o0",label:"“Tôi là tài xế của Nhung. Em gái tôi để quên tài liệu, anh mở cửa giúp 5 phút.”"},{id:"o1",label:"“Tôi là lễ tân khách sạn, cần lên kiểm tra minibar phòng 307.”"},{id:"o2",label:"“Tôi là bạn của Khánh, đang đứng dưới sảnh chờ.”"},{id:"o3",label:"“Tôi là quản lý khách sạn, đề nghị anh đổi phòng ngay.”"}], answer:"o0" },
        transition:{ timeLabel:"01:30 22/02/2026 · BÃI XE KHÁCH SẠN MINH HÀ", title:"DẤU VẾT RỜI KHỎI BÃI XE", narrative:"Camera hành lang ghi người hoodie đen vào 307 lúc 23:08, rời 23:17. Camera bãi xe cho thấy Tài rời xe 23:02 với áo hoodie đen và quay lại 23:25 không còn áo.", highlight:"Người khớp với dấu vết quay lại phòng 307 là tài xế Phạm Đức Tài.", nextLead:"Mở mảnh dữ liệu cuối trên điện thoại nạn nhân để xem thủ phạm đã tiếp cận Khánh bằng cách nào.", explain:"Chặng 2: D4 cho thấy Tài rời xe 23:02 mang áo hoodie đen, quay lại 23:25 không còn áo hoodie. D3 ghi người hoodie đen vào 307 lúc 23:08 và rời 23:17. Hai mốc thời gian khớp nhau.", backgroundImage:"/img/case4/transition-c3.png" } },
      { say: "Theo dấu tiền và vật chứng bỏ lại.", q: ["Bằng chứng nào củng cố việc phi tang áo hoodie?", ["Bảo vệ bãi xe thấy Tài quay lại không còn áo hoodie và áo hoodie được thu ở thùng rác bãi xe","Khánh tự bỏ áo hoodie","Không có vật chứng"], 0],
        task: { id:"c4_task_audit", type:"audit_stamps", stage:4, speaker:"Điều tra viên", speakerRole:"Phụ trách vụ án", title:"NHẬN ĐỊNH", subtitle:"Đối chiếu lời khai bảo vệ bãi xe, biên bản thu giữ và nhật ký tầng 3", hint:"D11 và D12 nói về áo hoodie; D13 chỉ là ghi nhận người mặc áo tối đi nhanh, chưa xác định danh tính.", penalty:60, options:[{id:"n1",label:"Bảo vệ bãi xe thấy Tài quay lại xe khoảng 23:25 và không còn áo hoodie."},{id:"n2",label:"Áo hoodie đen được thu giữ ở thùng rác gần bãi xe."},{id:"n3",label:"Nhật ký buồng phòng đã xác định chắc chắn người đi nhanh là Phạm Đức Tài."},{id:"n4",label:"Khánh nhận 20 triệu lúc 21:10 theo sao kê trích giao dịch."}], answer:{n1:"proven",n2:"proven",n3:"unknown",n4:"proven"} },
        transition:{ timeLabel:"02:00 22/02/2026 · PHÒNG HỒ SƠ", title:"VẬT CHỨNG SAU CÁNH CỬA", narrative:"Tin nhắn giả mạo, chuyển khoản và vật chứng bỏ lại cho thấy một kế hoạch bịt đầu mối được chuẩn bị trước.", highlight:"Áo hoodie và lời khai bảo vệ bãi xe khớp với người rời phòng 307.", nextLead:"Chốt hồ sơ kết luận.", explain:"Chặng 4: D10 cho thấy Khánh nhận 20 triệu lúc 21:10. D11/D12/D4 khớp việc Tài bỏ áo hoodie sau khi rời phòng. D13 chỉ là ghi nhận gián tiếp.", backgroundImage:"/img/case4/transition-c2.png" } },
      { say: "Đủ hồ sơ thì lập báo cáo.", transition:{ timeLabel:"03:00 22/02/2026 · PHÒNG HỒ SƠ", title:"KẾT LUẬN", narrative:"Các mảnh ghép đã đủ để kết luận.", highlight:"Chuỗi bằng chứng chỉ cùng một người có cơ hội và hành vi che giấu.", nextLead:"Nộp báo cáo.", explain:"Chặng 5: kết luận dựa trên toàn bộ chứng cứ.", backgroundImage:"/img/case4/transition-c3.png" } },
    ],
    excerpts: { e1:"Mở cửa bằng thẻ master (lễ tân).", e2:"Không có dấu phá khóa.", e3:"người đàn ông mặc áo hoodie đen", e4:"Quay lại chiếc sedan bạc", e5:"xóa giúp tôi tập giấy tờ đó", e6:"tài xế của Nhung", e7:"không còn mặc áo hoodie.", e8:"Tài bảo đi mua thuốc lá", e9:"phòng 307 bị trộm máy tính", e10:"+20.000.000 VNĐ  Nội dung: CT tien gap", e11:"01 áo hoodie màu đen, size L" },
  },
  "case-005": {
    chapters: [
      { say: "Đừng vội tin camera mất tín hiệu là toàn bộ sự thật.", q: ["Mốc nào có thật trong hồ sơ máy chủ?", ["Xóa thư mục lúc 23:01.", "Camera ghi rõ mặt thủ phạm.", "Không có log nào."], 0],
        task: { id:"c1_task_audit", type:"audit_stamps", stage:1, speaker:"Điều tra viên", speakerRole:"Phụ trách vụ án", title:"NHẬN ĐỊNH", subtitle:"Rà soát biên bản hiện trường và log máy chủ ban đầu", hint:"Dòng 23:05 trong log d2 ghi rõ máy nguồn IT-ADMIN-02; log chỉ phản ánh tài khoản/hệ thống, không định danh người ngồi máy.", penalty:60, options:[{id:"n1",label:"Camera cầu thang mất tín hiệu từ 22:55 đến 23:05."},{id:"n2",label:"Thư mục “Dự án An Phú” bị xóa lúc 23:01."},{id:"n3",label:"Phiên remote lúc 23:05 kết nối từ chính máy tính của Vy."},{id:"n4",label:"Log hệ thống xác định chính xác ai là người ngồi trước máy IT-ADMIN-02 lúc 23:05."}], answer:{n1:"proven",n2:"proven",n3:"refuted",n4:"unknown"} } },
      { say: "Xem ai còn ở trong tòa nhà.", q: ["Theo log thẻ, ai đã ra cổng trước 22:00?", ["Hưng và Châu.", "Minh và Linh.", "Chỉ Châu."], 0],
        task: { id:"c2_task_testimony", type:"two_testimonies", stage:2, speaker:"Điều tra viên", speakerRole:"Phụ trách vụ án", title:"Hai lời khai/tài liệu nào cho thấy Minh từng nhờ reset mật khẩu máy Hưng và Vy đã có đủ chứng từ để trình ban giám đốc?", subtitle:"Đối chiếu lời khai nhân viên IT với email dự thảo của Vy.", hint:"Lời khai IT d4 xác nhận Minh nhờ reset mật khẩu máy Hưng chiều hôm đó; email dự thảo d5 của Vy cho biết cô đã đối chiếu đủ chứng từ và sẽ trình ban giám đốc sáng mai.", penalty:75, badge:"LỜI KHAI", options:[{id:"t1",label:"Minh có nhờ tôi reset mật khẩu máy Hưng chiều hôm đó.",personId:"le-gia-minh",personName:"Lê Gia Minh",role:"Nhân viên IT"},{id:"t2",label:"Anh Hưng, em đã đối chiếu đủ chứng từ. Nếu không giải trình, em sẽ trình ban giám đốc sáng mai.",personId:"mai-thao-vy",personName:"Mai Thảo Vy",role:"Kế toán trưởng (email dự thảo)"},{id:"t3",label:"Máy IT-ADMIN-02 là máy quản trị. Tôi đã nói ai cũng biết máy IT-ADMIN-02 để mở.",personId:"le-gia-minh",personName:"Lê Gia Minh",role:"Nhân viên IT"},{id:"t4",label:"Tôi ở phòng server. Tôi có remote tool nhưng không dùng tài khoản Vy.",personId:"le-gia-minh",personName:"Lê Gia Minh",role:"Nhân viên IT"}], answer:["t1","t2"] },
        transition:{ timeLabel:"23:40 07/04/2026 · CẦU THANG TẦNG 3, TÒA NHÀ AN PHÚ", title:"TÀI KHOẢN KHÔNG PHẢI LÀ BÀN TAY", narrative:"Log máy chủ cho thấy hoạt động trên tài khoản Vy, nhưng log không tự nói ai đang ngồi trước máy. Camera cầu thang lại mất tín hiệu đúng khung thời gian nhạy cảm.", highlight:"Log hệ thống không chứng minh chính tay Vy xóa thư mục.", nextLead:"Đối chiếu thẻ ra vào, quyền truy cập hệ thống và lời khai để xem ai còn ở lại và ai có lý do đụng vào hồ sơ.", explain:"Chặng 1: D2 ghi Vy đăng nhập 22:48, thư mục bị xóa 23:01, tài khoản Vy kết thúc 23:02; 23:05 có phiên remote từ IT-ADMIN-02 kết nối lại bằng tài khoản Vy. D1 ghi camera cầu thang mất tín hiệu 22:55–23:05. Vì vậy chưa thể quy kết chính Vy thực hiện thao tác 23:05.", backgroundImage:"/img/case5/transition-c2.png" } },
      { say: "Ghép động cơ với đường đi.", q: ["Ai có cơ hội và dấu vết liên quan trực tiếp đến cú ngã ở cầu thang tầng 3?", ["Phan Quốc Hưng", "Trần Khánh Linh", "Đoàn Nhật Minh", "Lưu Bảo Châu"], 2],
        task: { id:"c3_task_mcq", type:"mcq", stage:3, speaker:"Điều tra viên", speakerRole:"Phụ trách vụ án", title:"Dòng thời gian nào trên camera hành lang tầng 3 cho thấy hướng di chuyển của Minh về phía cầu thang quanh khung mất tín hiệu 22:55–23:05?", subtitle:"Đối chiếu camera hành lang với khung 22:55–23:05 ở biên bản hiện trường.", hint:"Camera d6 ghi ba mốc 22:49, 22:57 và 23:06; đặt cạnh khung mất tín hiệu 22:55–23:05.", penalty:60, options:[{id:"o0",label:"22:49 – Minh đi từ phòng giám đốc về phía cầu thang; 22:57 – quay lại hướng phòng IT; 23:06 – đi xuống từ cầu thang."},{id:"o1",label:"21:10 – Hưng ra cổng; 21:28 – Hưng ra cổng; 21:55 – Châu ra cổng."},{id:"o2",label:"22:48 – Vy đăng nhập máy kế toán; 23:01 – thư mục bị xóa; 23:02 – đăng xuất."},{id:"o3",label:"22:20 – Vy vào lại tầng văn phòng; 22:50 – Minh quẹt thẻ vào cầu thang tầng 3."}], answer:"o0" },
        transition:{ timeLabel:"00:20 08/04/2026 · PHÒNG ĐIỀU TRA, TÒA NHÀ AN PHÚ", title:"AI CÒN Ở LẠI SAU 22:00", narrative:"Dữ liệu thẻ ra vào thu hẹp phạm vi người còn trong tòa nhà. Đồng thời, lời khai và email dự thảo cho thấy Vy đã nắm chứng từ và Minh có tiếp cận hệ thống nhạy cảm.", highlight:"Hưng và Châu đã ra cổng trước 22:00 theo log thẻ.", nextLead:"Ghép dấu vết cuối cùng ở hành lang tầng 3 để xác định ai ở gần cầu thang trong khung mất tín hiệu.", explain:"Chặng 2: D3 cho thấy Hưng ra 21:10/21:28 và Châu ra 21:55; Vy vào lại 22:20, Minh quẹt thẻ 22:50. D4 xác nhận Minh từng nhờ reset mật khẩu máy Hưng; d5 là email dự thảo cho thấy Vy đã đối chiếu đủ chứng từ và định trình ban giám đốc.", backgroundImage:"/img/case5/transition-c3.png" } },
      { say: "Rà vật chứng và tờ ghi tay.", q: ["Vật chứng nào cho thấy hành vi gấp gáp sau khi gây án?", ["Tờ ghi tay nhắc xóa log và mảnh vải tại tay vịn cầu thang", "Không có vật chứng nào", "Chỉ có hóa đơn ăn tối"], 0],
        task: { id:"c4_task_pair", type:"contradiction_pair", stage:4, speaker:"Điều tra viên", speakerRole:"Phụ trách vụ án", title:"Hai tài liệu nào bổ sung dấu vết vật lý/ghi chép cho giả thuyết xử lý hậu quả?", subtitle:"Ghép tờ ghi tay thu ở thùng rác IT với biên bản thu giữ mảnh vải.", hint:"D12 là tờ ghi tay nhắc 'xóa log cầu thang'; D13 là biên bản thu giữ mảnh vải sợi xanh đậm gần tay vịn.", penalty:70, options:[{id:"d12",label:"Tờ ghi tay trong thùng rác phòng IT",docId:"d12",code:"C05-TL12"},{id:"d13",label:"Biên bản thu giữ mảnh vải",docId:"d13",code:"C05-TL13"},{id:"d9",label:"Lịch sử thiết bị / USB",docId:"d9",code:"C05-TL09"},{id:"d10",label:"Biên bản lời khai bổ sung / đối chất ngắn",docId:"d10",code:"C05-TL10"}], answer:["d12","d13"] },
        transition:{ timeLabel:"01:10 08/04/2026 · PHÒNG HỒ SƠ", title:"DẤU VẾT SAU ĐĂNG NHẬP", narrative:"Sau cú ngã, còn có dấu vết cho thấy ai đó quay lại xử lý hậu quả.", highlight:"Tờ ghi tay và mảnh vải tạo thêm dấu vết vật lý ngoài dữ liệu log.", nextLead:"Chốt hồ sơ.", explain:"Chặng 4: D12 có dòng 'xóa log cầu thang'; D13 thu mảnh vải xanh đậm. Đây là dấu vết bổ trợ, cần đặt cạnh log/camera/lời khai.", backgroundImage:"/img/case5/transition-c2.png" } },
      { say: "Đủ hồ sơ thì lập báo cáo.", transition:{ timeLabel:"02:00 08/04/2026 · PHÒNG HỒ SƠ", title:"KẾT LUẬN", narrative:"Đủ bằng chứng để kết luận chuỗi hành vi.", highlight:"Log không nói thay cho người, nhưng chuỗi chứng cứ đã khớp.", nextLead:"Nộp báo cáo.", explain:"Chặng 5: kết luận dựa trên toàn bộ chứng cứ.", backgroundImage:"/img/case5/transition-c3.png" } },
    ],
    excerpts: { e1:"mất tín hiệu từ 22:55 đến 23:05", e2:"xóa thư mục Dự án An Phú", e3:"kết nối từ IT-ADMIN-02", e4:"Mình có giúp anh Hưng kiểm tra máy.", e5:"Trình ban giám đốc sáng mai", e6:"Đi từ hành lang về phía cầu thang", e7:"đi xuống từ cầu thang", e8:"Chuẩn bị vá lỗi xong", e9:"mở khóa phòng kế toán bằng thẻ bảo trì", e10:"USB lạ cắm vào 23:20", e11:"xóa log cầu thang", e12:"mảnh vải sợi xanh đậm mắc ở mép tay vịn" },
  },
};

// Sửa các ghi chú bị chép nhầm từ vụ khác.
const NOTE_FIXES: Record<string, Record<string, string>> = {
  "case-003": { s3q2: "Tú xác nhận có tác động vào khay đồ uống.", s3q3: "Tú biết Nam đang nghi ngờ mình." },
  "case-004": { s3q2: "Tài phủ nhận có thẻ phòng." },
  "case-005": { s3q3: "Minh nói bị ép nhưng phủ nhận đẩy người." },
};

export function applyTestV2(cases: DetectiveCaseRecord[]): DetectiveCaseRecord[] {
  for (const item of cases) {
    const c = item as any;

    for (const d of Object.values(c.dialogues) as any[]) {
      for (const o of d.options) {
        const fix = NOTE_FIXES[c.id]?.[o.id];
        if (fix) o.revealNote = fix;
      }
    }

    const cfg = CONFIG[c.id];
    if (!cfg) continue;
    c.flowVersion = 2;

    for (const doc of c.documents) {
      doc.code = `C${c.code.slice(-2)}-TL${doc.id.slice(1).padStart(2, "0")}`;
    }

    for (const e of c.evidence) {
      const excerpt = cfg.excerpts[e.id];
      const doc = c.documents.find((d: any) => d.id === e.sourceDocId);
      if (!excerpt || !doc?.content.includes(excerpt)) {
        console.warn('[seedTestV2] skip excerpt mismatch:', c.id, e.id, 'doc=', e.sourceDocId);
        continue;
      }
      e.sourceExcerpt = excerpt;
    }

    c.chapters = c.chapters.map((ch: any, i: number) => {
      const conf = cfg.chapters[i]!;
      const docIds = c.documents.filter((d: any) => d.chapter === ch.order).map((d: any) => d.id);
      const last = i === c.chapters.length - 1;
      const gate: any = {};
      if (docIds.length) gate.readDocIds = docIds;
      // Bỏ yêu cầu nối dây để qua chặng (giữ board/link như tính năng tự do).
      if (conf.q) {
        const [prompt, options, correct] = conf.q;
        gate.question = {
          id: `${ch.id}_q1`,
          prompt,
          options: options.map((label, n) => ({ id: `o${n}`, label })),
          correctOptionId: `o${correct}`,
        };
      }
      if (conf.task) gate.task = conf.task;
      return {
        ...ch,
        briefingLine: { speaker: "Điều tra viên", role: "Phụ trách vụ án", text: conf.say },
        fileBundles: docIds.length
          ? [{ id: `b${i + 1}`, code: `C${c.code.slice(-2)}-HS0${i + 1}`, label: ch.title, docIds }]
          : [],
        unlocks: {
          docIds,
          suspectIds: i === 0 ? [] : c.suspects.map((s: any) => s.id),
          board: true,
          notebook: true,
          hints: true,
          timeline: last,
          report: last,
        },
        gate,
        ...(conf.transition ? { transition: conf.transition } : {}),
      };
    });
  }
  return cases;
}
