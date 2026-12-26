import type { DetectiveCaseRecord } from "./types.js";
import { applyTestV2 } from "./seedTestV2.js";

const now = Date.now();
const base = (
  over: Partial<DetectiveCaseRecord> &
    Pick<
      DetectiveCaseRecord,
      | "id"
      | "slug"
      | "code"
      | "title"
      | "subtitle"
      | "description"
      | "location"
      | "time_label"
      | "difficulty"
      | "duration_minutes"
      | "tags"
      | "sort_order"
      | "briefing"
      | "victim"
      | "chapters"
      | "suspects"
      | "documents"
      | "evidence"
      | "dialogues"
      | "board_rules"
      | "timeline"
      | "hints"
      | "verdict_rules"
      | "solution"
    >,
): DetectiveCaseRecord => ({
  cover_image: "",
  thumb_image: "",
  status: "published",
  is_daily: 0,
  is_featured: 0,
  scoring: { total: 1000, evidence: 250, contradictions: 200, deduction: 250, verdict: 200, method: 100 },
  unlock_at: null,
  published_at: now,
  created_at: now,
  updated_at: now,
  ...over,
});

export const DETECTIVE_SEED_CASES: DetectiveCaseRecord[] = [
  base({
    id: "case-001",
    slug: "can-phong-khoa-kin",
    code: "CASE-001",
    cover_image: "/img/case1/thumbnail.png",
    thumb_image: "/img/case1/thumbnail.png",
    title: "Căn phòng khóa kín",
    subtitle: "Một cái chết không thể xảy ra... nhưng đã xảy ra.",
    description:
      "Một nhà sưu tầm cổ vật được tìm thấy tử vong trong phòng làm việc tại biệt thự ở Đà Lạt vào đêm muộn. Căn phòng được phát hiện ở trạng thái khóa kín, với cửa sổ đã chốt, và ban đầu không có dấu hiệu đột nhập rõ ràng. Nạn nhân là ông Lâm Quang Đức, 62 tuổi, người nổi tiếng kỹ tính, sống có quy củ và rất cẩn trọng trong chuyện riêng. Vụ việc xảy ra trong bối cảnh gia đình và những người thân cận vừa trải qua nhiều căng thẳng. Trong biệt thự tối hôm đó có bốn người có mối liên hệ trực tiếp với ông Đức: em trai, con gái, trợ lý riêng và người giúp việc. Mỗi người đều có lý do riêng để căng thẳng với nạn nhân, và mỗi người đều có một lời giải thích cho khoảng thời gian của mình. Phòng làm việc là không gian riêng tư nhất của ông Đức, nơi ông tiếp khách, cất giữ tài liệu và giữ những thói quen không muốn ai can thiệp. Chính vì vậy, một cái chết xảy ra tại đây tạo ra nhiều câu hỏi hơn là câu trả lời. Hiện trường ban đầu gợi cảm giác mọi thứ đã khép lại, nhưng cảm giác đó chưa chắc đã là sự thật. Những lịch hẹn, mối quan hệ gia đình, chuyện tiền bạc và thói quen sinh hoạt của nạn nhân trở thành các mảnh ghép cần được xem lại. Không có tiếng ồn lớn được báo cáo, không có dấu hiệu xô xát rõ rệt, và cũng không có lời tạm biệt. Điều tra viên phải bắt đầu từ những chi tiết nhỏ nhất: một căn phòng đóng kín, một buổi tối bất thường và các mối quan hệ không còn êm đẹp. Vụ án đòi hỏi sự bình tĩnh, khả năng đọc kỹ tài liệu và so sánh lời khai với dữ kiện khách quan.",
    location: "Biệt thự nhà họ Lâm, Đà Lạt",
    time_label: "23:40, 14/11/2025",
    difficulty: "medium",
    duration_minutes: 35,
    tags: ["khóa kín", "thừa kế", "giả mạo"],
    sort_order: 100,
    is_featured: 1,
    is_daily: 1,
    briefing: {
      summary:
        "Ông Lâm Quang Đức (62 tuổi), nhà sưu tầm cổ vật, được phát hiện tử vong trong phòng làm việc riêng trên tầng 2 biệt thự nhà họ Lâm tại Đà Lạt. Thời điểm được ghi nhận là đêm 14/11/2025, địa điểm là phòng làm việc của chính nạn nhân. Căn phòng nơi ông được tìm thấy ở trạng thái khóa kín từ bên trong, với cửa sổ đã chốt. Những người có mặt trong biệt thự gồm em trai ông là Lâm Quang Huy, con gái Trần Mai Anh, trợ lý riêng Ngô Văn Khôi và người giúp việc Phạm Thu Hà. Ông Đức là người sống có nề nếp, làm việc theo lịch rõ ràng và giữ nhiều thói quen cố định trong phòng làm việc. Ông nổi tiếng trong giới sưu tầm, tính cẩn trọng, khó tính và ít khi chia sẻ việc riêng với người khác. Trước khi xảy ra vụ việc, ông vừa trải qua giai đoạn căng thẳng liên quan đến tài chính, gia đình và việc quản lý bộ sưu tập. Các mối quan hệ quanh ông Đức không hoàn toàn yên ổn: có tranh chấp tiền bạc, có bất đồng về tương lai của bộ sưu tập, và có những chuyện riêng tư chưa được giải thích rõ. Người giúp việc là người phát hiện tình huống bất thường vào sáng hôm sau. Cảnh sát đã lập biên bản hiện trường, ghi nhận ảnh chụp, thu thập nhật ký cuộc hẹn và các tài liệu liên quan. Lời khai ban đầu của những người trong biệt thự có vẻ đầy đủ, nhưng chưa thể xem là câu trả lời cuối cùng. Vụ án đặt điều tra viên vào một bối cảnh quen thuộc của dòng án khóa phòng: một cái chết xảy ra ở nơi tưởng như không ai có thể can thiệp. Để đi tiếp, cần đọc chậm hồ sơ, phân biệt điều hiển nhiên với điều chỉ có vẻ hiển nhiên, và lần lượt kiểm tra từng lời kể.",
      mission:
        "Xác định ai đã gây ra cái chết của ông Đức, hung thủ đã dựng nên hiện trường khóa kín bằng cách nào, và vì động cơ gì. Bạn cần đối chiếu lời khai với dữ liệu camera, nhật ký, tin nhắn phục hồi và dấu vết vật lý để tìm ra mâu thuẫn mà hung thủ không thể giải thích.",
      location: "Biệt thự nhà họ Lâm, Đà Lạt",
      timeLabel: "23:40, 14/11/2025",
      hook: "Một căn phòng khóa kín không bao giờ là lời giải — nó là câu hỏi. Và người đặt ra câu hỏi đó luôn tin rằng sẽ không ai dám hỏi lại.",
    },
    victim: {
      name: "Lâm Quang Đức",
      age: 62,
      role: "Nhà sưu tầm cổ vật",
      bio: "Ông Đức là người có tiếng trong giới sưu tầm cổ vật miền Trung và Tây Nguyên, sở hữu bộ sưu tập gốm men ngọc, tranh lụa và đồ đồng được định giá hàng chục tỷ đồng. Ông nổi tiếng khó tính, cầu toàn và không tin ai hoàn toàn, kể cả người thân. Mấy tháng gần đây ông bắt đầu rà soát lại sổ sách mua bán và phát hiện nhiều khoản chi bất thường. Ông có mâu thuẫn tiền bạc kéo dài với em trai là ông Huy, căng thẳng với cô con gái Mai Anh vì cô muốn bán bớt bộ sưu tập, và tối 14/11 ông đã gặp luật sư để chốt sửa di chúc. Theo lời những người làm lâu năm, đó là lần đầu tiên ông Đức nói với họ rằng 'ông không còn biết nên tin ai'.",
      image: "/img/case1/Lâm Quang Đức.png",
      cause:
        "Ngạt khí CO trong phòng kín. Giám định sơ bộ tại hiện trường ghi nhận nồng độ COHb trong máu rất cao, đồng thời phát hiện dấu hiệu của một loại thuốc an thần nồng độ thấp, đang chờ kết quả xét nghiệm chính thức. Thời điểm tử vong ước tính khoảng 21:45–22:30 ngày 14/11.",
    },
    chapters: [
      {
        id: "c1",
        order: 1,
        title: "Hiện trường",
        objective: "Khảo sát phòng làm việc tầng 2: cửa, ổ khóa, khe hở, lò gas, cặn trà và nhật ký cuộc hẹn. Phân biệt dấu vết tai nạn với dấu vết bị dàn dựng.",
      },
      {
        id: "c2",
        order: 2,
        title: "Alibi và camera",
        objective: "Đối chiếu lời khai các nhân sự trong nhà với camera hành lang, hành vi rời phòng và những vật còn ở hiện trường.",
      },
      {
        id: "c3",
        order: 3,
        title: "Dòng tiền cổ vật",
        objective: "Lần theo hóa đơn, ghi chép tay và tin nhắn để xác định ai hưởng lợi từ việc nâng giá cổ vật và ai đang bị ông Đức siết.",
      },
      {
        id: "c4",
        order: 4,
        title: "Nguồn thuốc và mốc tử vong",
        objective: "Đối chiếu nguồn thuốc an thần, camera nhà thuốc và kết quả pháp y để khóa khoảng thời gian và cơ hội gây án.",
      },
      {
        id: "c5",
        order: 5,
        title: "Chốt hồ sơ",
        objective: "Chốt thủ phạm, động cơ và chuỗi hành vi dựa trên chứng cứ đã kiểm chứng.",
      },
    ],
    suspects: [
      {
        id: "s1",
        name: "Lâm Quang Huy",
        avatar: "/img/case1/Lâm Quang Huy.png",
        age: 55,
        role: "Em trai nạn nhân",
        bio: "Ông Huy từng điều hành một xưởng chế biến gỗ ở Lâm Đồng nhưng thua lỗ nhiều năm liền, hiện nợ ngân hàng và vài chủ nợ tư nhân khoảng 2 tỷ đồng. Ông đã nhiều lần vay anh trai và bị từ chối, lần gần nhất cách đây hai tuần. Ông biết rõ két sắt trong phòng làm việc chứa những món cổ vật giá trị nhất, và cũng biết anh mình đang định sửa di chúc. Tính nóng nảy, hay buông lời nặng nề khi tức giận nhưng theo những người trong nhà, ông Huy 'nói to hơn làm'.",
        alibi:
          "Nói rằng ngồi xem TV ở phòng khách từ 22:00 đến 00:00, chỉ rời đi vệ sinh một lần. Bà Hà có đi ngang qua thấy ông ngồi đó.",
        motive:
          "Nợ nần chồng chất và nguy cơ bị gạch tên khỏi di chúc. Cái chết của anh trai sẽ mở đường cho ông nhận một phần tài sản lớn để trả nợ.",
        traits: ["nóng nảy", "thiếu tiền", "hay oán trách", "nói nhiều"],
      },
      {
        id: "s2",
        name: "Trần Mai Anh",
        avatar: "/img/case1/Trần Mai Anh.png",
        age: 29,
        role: "Con gái nạn nhân",
        bio: "Mai Anh tốt nghiệp ngành quản trị nghệ thuật ở nước ngoài, về nước hai năm trước và muốn đưa một phần bộ sưu tập ra đấu giá để mở một không gian triển lãm riêng. Ông Đức kịch liệt phản đối, từng nói thẳng 'bán đi một món là bán đi một phần của ba'. Một tuần trước, hai cha con cãi nhau gay gắt và ông Đức đe dọa gạch tên cô khỏi di chúc. Cô là người hiểu giá trị của từng món cổ vật nhất trong nhà, và cũng biết cha mình hay thay đổi mã két theo thói quen.",
        alibi:
          "Nói rằng về phòng ngủ lúc khoảng 22:30 và đeo tai nghe nghe nhạc đến khuya. Camera chỉ ghi nhận cô xuất hiện ở hành lang tầng 2 lúc 22:35 trong hai phút.",
        motive: "Bị đe dọa tước quyền thừa kế và mất cơ hội thực hiện dự án triển lãm mà cô theo đuổi nhiều năm.",
        traits: ["lạnh lùng", "am hiểu cổ vật", "tự ái cao", "kiểm soát cảm xúc tốt"],
      },
      {
        id: "s3",
        name: "Ngô Văn Khôi",
        avatar: "/img/case1/Ngô Văn Khôi.png",
        age: 41,
        role: "Trợ lý riêng",
        bio: "Khôi làm trợ lý cho ông Đức tám năm, quản lý lịch trình, hợp đồng mua bán cổ vật và giữ chìa khóa dự phòng của phòng làm việc. Anh là người duy nhất ngoài ông Đức được ra vào phòng làm việc tự do. Bên ngoài, anh cẩn thận, kín tiếng, luôn đúng giờ và được ông chủ tin tưởng. Nhưng sổ sách mua cổ vật gần hai năm nay có nhiều hóa đơn bị nâng giá, phần chênh lệch đã chảy vào một tài khoản mà ông Đức mới phát hiện cách đây ít ngày. Khôi biết cấu trúc biệt thự, biết thói quen của ông Đức, và biết chính xác cách ổ khóa trái trong phòng làm việc hoạt động.",
        alibi:
          "Nói rằng đến biệt thự lúc 20:55 để giao tài liệu và rời đi lúc 21:30. Ông Đức bảo sẽ tự khóa cửa như mọi khi. Sau đó anh về nhà và không quay lại.",
        motive:
          "Bị ông Đức phát hiện biển thủ khoảng 300 triệu đồng tiền mua cổ vật và sắp bị đổi mã két, nơi lưu giữ hồ sơ có thể phơi bày toàn bộ sai phạm.",
        traits: ["cẩn thận", "biết cấu trúc nhà", "kiên nhẫn", "giỏi che giấu cảm xúc"],
      },
      {
        id: "s4",
        name: "Phạm Thu Hà",
        avatar: "/img/case1/Phạm Thu Hà.png",
        age: 38,
        role: "Người giúp việc",
        bio: "Bà Hà làm việc tại biệt thự năm năm, phụ trách bếp, dọn dẹp và chuẩn bị trà cho ông Đức mỗi tối. Bà là người nắm rõ thói quen sinh hoạt của chủ nhà hơn bất kỳ ai, nhưng cũng là người ít được hỏi ý kiến nhất. Bà hay quan sát, ít nói, và rất sợ bị cuốn vào rắc rối, đặc biệt khi chuyện liên quan đến gia đình chủ. Bà là người phát hiện thi thể vào sáng hôm sau.",
        alibi:
          "Nói rằng ở nhà bếp dọn dẹp đến khoảng 23:00 rồi về phòng riêng ở tầng trệt. Trong lúc đó có đi ngang phòng khách, thấy ông Huy ngồi xem TV.",
        motive:
          "Không rõ động cơ tài chính. Có một vài va chạm nhỏ với ông Đức về giờ giấc, nhưng không có dấu hiệu thù oán nghiêm trọng.",
        traits: ["hay quan sát", "sợ phiền phức", "trung thành", "cẩn trọng với lời nói"],
      },
      {
        id: "s5",
        name: "Trương Minh Hải",
        avatar: "/img/case1/Trương Minh Hải.png",
        age: 39,
        role: "Chủ cửa hàng đồ cổ (TP.HCM)",
        bio: "Hải là đối tác mua bán cổ vật quen của Khôi, người được lưu tên 'M.H' trong các tin nhắn phục hồi. Các hóa đơn mua gốm men ngọc qua tay Hải có chênh lệch giá so với ghi chép của ông Đức. Hải khai chỉ làm ăn với Khôi, không quen ông Đức.",
        alibi: "Khai ở TP.HCM tối 14/11, có hóa đơn ăn tối và xác nhận nhân viên cửa hàng; không có ghi nhận di chuyển đến Đà Lạt.",
        motive: "Lợi ích tài chính từ các thương vụ cổ vật bị nâng giá cùng Khôi.",
        traits: ["tỉnh táo", "khôn ngoan", "né tránh rủi ro"],
      },
      {
        id: "s6",
        name: "Vũ Thị Ngọc",
        avatar: "/img/case1/Vũ Thị Ngọc.png",
        age: 34,
        role: "Dược sĩ nhà thuốc Hòa Bình (Đà Lạt)",
        bio: "Ngọc là dược sĩ ca tối tại nhà thuốc Hòa Bình. Hồ sơ bán thuốc cho thấy có một hộp thuốc an thần dạng viên được bán trong chiều 14/11 theo hóa đơn ghi tên người mua không rõ ràng. Ngọc không quen gia đình ông Đức.",
        alibi: "Trực ca tại nhà thuốc đến 21:00 ngày 14/11, có sổ ca và camera nhà thuốc.",
        motive: "Không có mâu thuẫn cá nhân với nạn nhân; chỉ liên quan nếu có sai sót bán thuốc.",
        traits: ["điềm tĩnh", "cẩn thận", "sợ bị liên lụy"],
      },
    ],
    documents: [
      {
        id: "d1",
        
        title: "Biên bản hiện trường",
        type: "report",
        chapter: 1,
        description: "Ghi nhận ban đầu của cảnh sát tại phòng làm việc tầng 2.",
        content: `BIÊN BẢN KHÁM NGHIỆM HIỆN TRƯỜNG
Số: 114/BB-HT (hư cấu)
Lập lúc: 08:20 ngày 15/11/2025
Địa điểm: phòng làm việc tầng 2, biệt thự nhà họ Lâm, Đà Lạt
Người báo tin: bà Phạm Thu Hà (người giúp việc), lúc 07:10

I. Diễn biến tiếp cận
Sáng 15/11, bà Hà mang bữa sáng lên tầng 2 như thường lệ thì thấy cửa phòng làm việc đóng kín. Bà gõ cửa và gọi nhiều lần nhưng không có tiếng trả lời. Đèn trong phòng vẫn sáng (thấy qua khe cửa). Bà báo cho ông Lâm Quang Huy và hai người cùng gọi 113. Thợ khóa mở cửa lúc 07:42 dưới sự chứng kiến của cảnh sát. Khi cửa mở có mùi khét nhẹ và không khí ngột ngạt; lực lượng cứu hộ mở các cửa sổ (đã chốt từ bên trong, chốt còn nguyên trước khi mở) rồi mới vào.

II. Vị trí nạn nhân
Nạn nhân ngồi gục trên bàn làm việc, đầu nghiêng sang trái, hai tay buông xuống. Không có vết thương ngoài, không dấu hiệu vật lộn, không đồ đạc đổ vỡ. Giấy tờ trên bàn sắp xếp gọn gàng.
Cạnh tay phải nạn nhân là một tách trà sứ còn khoảng một phần ba. Bên cạnh là ấm trà đặt trên đế giữ nhiệt bằng đồng, nước trong ấm vẫn còn ấm. Cặn trà và nước trong ấm đã được niêm phong gửi giám định.

III. Lò sưởi gas
Lò sưởi gas trong phòng vẫn bật ở mức nhỏ khi lực lượng cứu hộ vào. Một bình gas mini đặt gần bệ cửa sổ, van còn mở. Thiết bị đo CO mang theo báo mức rất cao ngay tại ngưỡng cửa. Phòng rộng khoảng 24 mét vuông, không có quạt hút, chỉ có cửa sổ.

IV. Cửa và khe cửa
Cửa mở ra phía hành lang. Một chiếc khăn ướt (khăn tắm trắng, gấp dọc) nằm sát chân cửa phía trong, lấp kín khe hở dưới cửa. Khăn đã khô một phần ở mép, phần giữa vẫn ẩm.

V. Khóa cửa
Khóa trái loại ổ cơ, vặn bằng chìa ở mặt ngoài, mặt trong có núm vặn. Khi thợ khóa đến, lẫy khóa ở vị trí khóa. Chìa chính của phòng được tìm thấy trong ngăn kéo bàn làm việc. Theo lời gia đình, chỉ có một chìa dự phòng khác, do ông Ngô Văn Khôi (trợ lý) giữ.
Thợ khóa mở bằng dụng cụ chuyên dụng, không để lại vết ngoài ổ. Tuy nhiên, ngay cạnh lỗ chìa có một vết xước nhỏ, cũ hơn các vết do dụng cụ của thợ khóa (xem ảnh d2).

VI. Két sắt và bàn làm việc
Két sắt trong phòng đóng, chưa bị mở. Trên bàn có một tờ giấy ghi sẵn dãy số mã mới, chưa được cài đặt: kỹ thuật viên xác nhận núm mã két vẫn ở mã cũ.
Cặp tài liệu da màu nâu của ông Ngô Văn Khôi để cạnh sofa. Bên trong có bản sao hợp đồng và hóa đơn mua cổ vật năm 2024-2025.

VII. Kết luận sơ bộ của bác sĩ pháp y tại hiện trường
Nạn nhân tử vong do ngạt khí CO, khoảng 21:45-22:30 ngày 14/11. Có dấu hiệu của thuốc an thần nồng độ thấp trong mẫu máu nhanh; chờ xét nghiệm chính thức. Ghi nhận ban đầu: vụ việc không loại trừ khả năng có yếu tố can thiệp.`,
        evidenceIds: ["e1", "e2", "e3"],
      },
            {
        id: "d1p1",
        title: "Ảnh hiện trường",
        type: "photo",
        chapter: 1,
        description: "",
        image: "/img/can-phong-khoa-kin/doc-d1.png",
        content: "-",
      },
      {
        id: "d1p2",
        title: "Ảnh hiện trường",
        type: "photo",
        chapter: 1,
        description: "",
        image: "/img/can-phong-khoa-kin/doc-d1b.png",
        content: "-",
      },
      {
        id: "d1p3",
        title: "Ảnh hiện trường",
        type: "photo",
        chapter: 1,
        description: "",
        image: "/img/can-phong-khoa-kin/doc-d1c.png",
        content: "-",
      },
      {
        id: "d2p1",
        title: "Ảnh hiện trường",
        image: "/img/case1/case1-scene-1-chan-cua.png",
        type: "photo",
        chapter: 1,
        description: "",
        content: "Ảnh cận cảnh chân cửa phía trong: chiếc khăn tắm trắng nằm sát chân cửa, mép khăn đã khô nhưng phần giữa vẫn sẫm màu vì ẩm. Khe cửa phía trong có một sợi vải mỏng kẹt lại ở bản lề phụ, màu xám nhạt, chưa xác định có trùng chất liệu với khăn hay không (đã thu mẫu). Một chiếc khăn ướt (khăn tắm trắng, gấp dọc) nằm sát chân cửa phía trong, lấp kín khe hở dưới cửa.",
        evidenceIds: ["e3"],
      },
      {
        id: "d2p2",
        title: "Ảnh hiện trường",
        image: "/img/case1/case1-scene-2-o-khoa.png",
        type: "photo",
        chapter: 1,
        description: "",
        content: "Ổ khóa, nhìn từ hành lang: quanh lỗ chìa có nhiều vết xước mới do dụng cụ của thợ khóa. Riêng một vết xước nhỏ, dài khoảng 4 mm, nằm lệch ở mép phải lỗ chìa, nông hơn nhưng bám bụi đồng cũ, cho thấy có từ trước lúc thợ khóa đến. Hướng vết xước phù hợp với đầu chìa trượt khi tra chìa vội vào ổ từ phía ngoài.",
        evidenceIds: ["e4"],
      },
      {
        id: "d2p3",
        title: "Ảnh hiện trường",
        image: "/img/case1/case1-scene-3-num-van.png",
        type: "photo",
        chapter: 1,
        description: "",
        content: "Núm vặn mặt trong: không có dấu tay lạ, chỉ có dấu vân tay của nạn nhân.",
      },
      {
        id: "d3",
        title: "Nhật ký cuộc hẹn",
        type: "diary",
        chapter: 1,
        description: "Trang lịch viết tay của ông Đức ngày 14/11, lấy từ bàn làm việc.",
        content:
          "Trang lịch ngày 14/11 (chữ viết tay của ông Đức):\n\n14/11\n- 19:00: Gặp luật sư Tín (chốt sửa di chúc)\n- 20:30: Gọi Khôi vào nói chuyện về 'thiếu 300 triệu' (ghi chú sau bằng bút khác: 'dời sang 20:55 vì Khôi đến trễ')\n- 21:00: Uống trà một mình, không làm phiền\n- Ghi chú lề trang: 'Đổi mã két sắt tối nay.'\n\nGhi chú rời kẹp ở góc trang:\n- 'Hóa đơn gốm men ngọc tháng 3: giá ghi 480, người bán nói chỉ bán 180 → hỏi lại Khôi.'\n- 'Không nói với Huy chuyện di chúc trước khi ký.'\n- 'Mai Anh chưa trả lời chuyện bộ sưu tập. Cứng đầu giống mình.'\n- 'Nếu Khôi không giải trình được thì sáng mai báo công an.'\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Tài liệu được thu giữ tại bàn làm việc của nạn nhân, niêm phong cùng nhóm chứng cứ giấy tờ.\n- Trang lịch phản ánh lịch làm việc và các ghi chú cá nhân của ông Đức trong ngày 14/11/2025.\n- Các mốc giờ trong lịch (19:00, 20:30/20:55, 21:00) được dùng để đối chiếu với lời khai và dữ liệu camera.\n- Các ghi chú rời kẹp ở góc trang được giữ nguyên vị trí tương đối trong hồ sơ ảnh chụp hiện trạng.\n- Nội dung trên chỉ là ghi chép cá nhân; cần đối chiếu với chứng cứ khác trước khi đưa ra nhận định điều tra.",
        evidenceIds: ["e5", "e6"],
      },
      {
        id: "d4",
        title: "Trích xuất camera cổng",
        type: "report",
        chapter: 2,
        description: "Dữ liệu camera cổng và hành lang tầng 2 của biệt thự, tối 14/11.",
        content: `TRÍCH XUẤT CAMERA - NGÀY 14/11/2025
Nguồn: camera cổng chính (CAM-01) và camera hành lang tầng 2 (CAM-04)

20:55 - CAM-01: Khôi bước vào cổng, tay xách cặp tài liệu da màu nâu, đi thẳng lên cầu thang. CAM-04 ghi nhận Khôi vào phòng làm việc của ông Đức.
21:28 - CAM-04: Khôi ra khỏi phòng làm việc, đóng cửa, tay không cầm cặp, đi nhanh xuống cầu thang. CAM-01 ghi nhận anh qua cổng lúc 21:28, nhìn đồng hồ, lên xe máy rời đi.
22:10 - CAM-04: Huy từ cầu thang lên hành lang tầng 2, tay cầm ly rượu. Ông đứng trước cửa phòng làm việc khoảng một phút, gõ hai lần, rồi quay xuống.
22:35 - CAM-04: Mai Anh đi vào hành lang, dừng trước cửa phòng làm việc khoảng 20 giây, thử tay nắm rồi quay về phòng sau 2 phút.
Không ghi nhận ai ra vào cổng sau 21:28 cho đến 07:00 sáng hôm sau.

Ghi chú kỹ thuật: camera hành lang tầng 2 chỉ bao quát khu vực cầu thang và phía trước cửa phòng làm việc. Không có camera bên trong phòng. Camera cổng sau của biệt thự không hoạt động trong tuần này (đang chờ sửa).`,
        evidenceIds: ["e7", "e8"],
      },
      {
        id: "d5",
        title: "Lời khai của Khôi",
        type: "statement",
        chapter: 2,
        description: "Trợ lý riêng khai tại cơ quan điều tra, 10:30 ngày 15/11.",
        content:
          "BIÊN BẢN LẤY LỜI KHAI\nNgười khai: Ngô Văn Khôi, 41 tuổi, trợ lý riêng của nạn nhân.\n\nHỏi: Anh đến biệt thự lúc mấy giờ và để làm gì?\nĐáp: Tôi đến lúc 20:55 để đưa tài liệu cho ông Đức. Ông ấy dặn tôi mang hợp đồng và hóa đơn gốm men ngọc lên cho ông xem.\n\nHỏi: Anh rời đi lúc mấy giờ?\nĐáp: Khoảng 21:30. Ông ấy bảo sẽ tự khóa cửa như mọi khi. Tôi không quay lại.\n\nHỏi: Vì sao cặp tài liệu của anh vẫn ở trong phòng?\nĐáp: Cặp tài liệu tôi để trong phòng theo yêu cầu của ông, vì sáng hôm sau ông muốn xem lại.\n\nHỏi: Khi anh rời đi, ông Đức đang làm gì?\nĐáp: Ông ngồi ở bàn làm việc, uống trà. Ông có vẻ mệt nhưng vẫn tỉnh táo, nói chuyện bình thường.\n\nHỏi: Anh có biết cửa phòng khóa trái không?\nĐáp: Tôi biết. Ông ấy lúc nào cũng khóa trái khi làm việc buổi tối. Cái ổ đó khóa từ bên trong bằng núm, từ bên ngoài phải dùng chìa.\n\nHỏi: Anh có chìa dự phòng không?\nĐáp: Tôi giữ một chiếc, nhưng tôi không dùng tối hôm đó.\n\nHỏi: Về khoản 300 triệu mà ông Đức nêu trong nhật ký?\nĐáp: Chỉ là hiểu lầm sổ sách, tôi sẽ giải trình.\n\nHỏi: Anh có chạm vào lò sưởi gas hay khăn ở chân cửa không?\nĐáp: Không. Lò ông ấy bật từ chiều vì trời lạnh. Tôi không biết chuyện cái khăn.\n\nHỏi: Khi rời phòng làm việc, anh có khóa cửa hay cài chốt cửa sổ không?\nĐáp: Tôi chỉ đóng cửa lại như thường lệ. Tôi không đụng vào cửa sổ.\n\nHỏi: Sau khi rời biệt thự lúc khoảng 21:28, anh có quay lại hay liên hệ với ai trong nhà không?\nĐáp: Tôi không quay lại. Tôi đi thẳng về như đã trình bày.\n\nHỏi: Anh có muốn bổ sung hay chỉnh sửa điểm nào trong lời khai này không?\nĐáp: Không. Tôi đã nói đúng sự thật.\n\nBiên bản đã được đọc lại cho người khai nghe, cùng xác nhận và ký tên (hư cấu).",
        evidenceIds: ["e9"],
      },
      {
        id: "d6",
        title: "Tin nhắn phục hồi",
        type: "message",
        chapter: 2,
        description: "Tin nhắn phục hồi từ điện thoại của Khôi, giữa Khôi và số liên hệ lưu là 'M.H'.",
        content: `TIN NHẮN PHỤC HỒI - Điện thoại của Ngô Văn Khôi
Số liên hệ 'M.H' đăng ký tên Trương Minh Hải, chủ một cửa hàng đồ cổ ở TP.HCM (không phải thành viên gia đình nạn nhân).

17:40 M.H: 'Hàng bên anh còn không? Tôi cần chốt trước thứ Sáu.'
17:42 Khôi: 'Còn. Nhưng sổ sách bên này sắp lộ, tôi đang tìm cách.'
20:12 Khôi: 'Ông ấy biết rồi. Tối nay ông đổi mã két.'
20:13 M.H: 'Anh còn chìa khóa phụ chứ?'
20:14 Khôi: 'Còn. Nhưng cửa ông ấy sẽ khóa trái.'
20:15 M.H: 'Khóa trái không phải vấn đề nếu anh còn chìa dự phòng.'
20:16 Khôi: 'Đừng làm gì dại dột.'
20:17 M.H: 'Tôi chỉ nói cho anh biết là còn cách. Quyết định là của anh.'
21:34 Khôi: 'Tôi ra khỏi nhà rồi. Đừng nhắn nữa.'

Ghi chú kỹ thuật: tin nhắn lúc 20:12-20:17 đã bị xóa khỏi điện thoại và được khôi phục từ bộ nhớ. Các tin nhắn ngay trước và sau không bị xóa.`,
        evidenceIds: ["e10"],
      },
      {
        id: "d8",
        title: "Đơn tiếp nhận tin báo",
        type: "report",
        chapter: 1,
        description: "Phiếu tiếp nhận tin báo ban đầu (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nPHIẾU TIẾP NHẬN TIN BÁO\nSố: 114/TN (hư cấu)\nThời gian tiếp nhận: 07:12 ngày 15/11/2025\nCán bộ tiếp nhận: Trực ban (hư cấu)\n\nI. Người báo tin\n- Họ tên: Phạm Thu Hà (người giúp việc).\n- Địa điểm báo tin: biệt thự nhà họ Lâm, Đà Lạt.\n\nII. Nội dung tin báo\n- Sáng 15/11, bà Hà mang bữa sáng lên tầng 2 thì thấy cửa phòng làm việc đóng kín.\n- Gõ cửa và gọi nhiều lần nhưng không có tiếng trả lời; đèn trong phòng vẫn sáng (thấy qua khe cửa).\n- Gia đình đã gọi 113; đề nghị lực lượng chức năng hỗ trợ.\n\nIII. Xử lý ban đầu\n- Ghi nhận tin báo, điều phối tổ công tác phối hợp đơn vị địa bàn.\n- Đề nghị bảo vệ hiện trạng khu vực tầng 2 cho đến khi tổ công tác đến.\n\nGhi chú: Phiếu lập theo thông tin báo tin ban đầu (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d9",
        title: "Biên bản niêm phong vật chứng",
        type: "report",
        chapter: 2,
        description: "Biên bản niêm phong/thu giữ vật chứng tại hiện trường (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN NIÊM PHONG, THU GIỮ VẬT CHỨNG\nSố: 114/NP (hư cấu)\nThời gian lập: 09:10 ngày 15/11/2025\nĐịa điểm: Phòng làm việc tầng 2, biệt thự nhà họ Lâm, Đà Lạt\n\nI. Căn cứ\n- Căn cứ biên bản khám nghiệm hiện trường lập lúc 08:20 ngày 15/11/2025.\n\nII. Vật chứng thu giữ/niêm phong (tóm tắt)\n1. Tách trà sứ cạnh tay phải nạn nhân (mẫu cặn trà) — niêm phong.\n2. Ấm trà/đế giữ nhiệt (mẫu nước trong ấm) — niêm phong.\n3. Khăn tắm trắng tại khe cửa phía trong — niêm phong.\n4. Bình gas mini gần bệ cửa sổ (ghi nhận hiện trạng van) — thu giữ theo quy trình.\n5. Tờ giấy ghi dãy số mã két trên bàn — thu giữ.\n6. Cặp tài liệu da màu nâu cạnh sofa — thu giữ để kiểm kê.\n\nIII. Xác nhận\n- Việc niêm phong được thực hiện trước sự chứng kiến của người liên quan có mặt.\n- Vật chứng được bàn giao theo quy trình lưu kho hồ sơ (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d10",
        title: "Biên bản khám nghiệm tử thi chi tiết",
        type: "report",
        chapter: 4,
        description: "Kết quả khám nghiệm tử thi chi tiết (hư cấu), phù hợp ghi nhận hiện trường.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nTRUNG TÂM PHÁP Y\nBIÊN BẢN KHÁM NGHIỆM TỬ THI CHI TIẾT\nSố: 114/PKTT (hư cấu)\nThời gian lập: 15/11/2025\nNạn nhân: Lâm Quang Đức (nam, 62 tuổi)\n\nI. Căn cứ và tình trạng tiếp nhận\n- Căn cứ biên bản khám nghiệm hiện trường (08:20 ngày 15/11/2025, phòng làm việc tầng 2, biệt thự nhà họ Lâm, Đà Lạt).\n- Tiếp nhận thông tin hiện trường: phòng kín, cửa sổ chốt từ bên trong, lò sưởi gas bật mức nhỏ, có dấu hiệu ngạt khí.\n\nII. Khám ngoài\n- Không ghi nhận vết thương xuyên thấu, không dấu hiệu vật lộn phù hợp gây thương tích trực tiếp.\n- Dấu hiệu bên ngoài phù hợp ngạt khí CO theo ghi nhận ban đầu tại hiện trường.\n- Lấy mẫu máu/mô theo quy trình để xét nghiệm độc chất và thuốc.\n\nIII. Kết quả xét nghiệm/nhận định bước đầu\n- Nguyên nhân tử vong: ngạt khí CO (phù hợp kết luận sơ bộ tại hiện trường).\n- Thời điểm tử vong ước tính: khoảng 21:45-22:30 ngày 14/11/2025.\n- Có dấu hiệu thuốc an thần nồng độ thấp trong mẫu máu nhanh; chờ kết luận xét nghiệm chính thức.\n- Mẫu cặn trà và nước trong ấm đã niêm phong phục vụ xét nghiệm.\n\nIV. Ghi chú\n- Kết luận cuối cùng căn cứ hồ sơ xét nghiệm chính thức.\n- Tài liệu phục vụ điều tra (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d11",
        title: "Biên bản lời khai bổ sung / đối chất ngắn",
        type: "statement",
        chapter: 2,
        description: "Làm rõ mâu thuẫn giữa lời khai và camera (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN LỜI KHAI BỔ SUNG / ĐỐI CHẤT NGẮN\nSố: 114/BS-DC (hư cấu)\nThời gian: 16/11/2025\nNgười tham gia: Ngô Văn Khôi (trợ lý); Điều tra viên (hư cấu)\n\nHỏi: Anh xác nhận lại thời điểm rời phòng làm việc của ông Đức tối 14/11?\nĐáp: Tôi rời sau khi nói chuyện, khoảng cuối 21 giờ. Tôi đóng cửa lại như thường lệ.\n\nHỏi: Camera hành lang ghi nhận 21:28 anh ra khỏi phòng làm việc, đóng cửa, tay không cầm cặp, đi nhanh xuống cầu thang. Anh giải thích thế nào?\nĐáp: Tôi xác nhận tôi ra lúc đó. Tôi đi vội nên không cầm cặp.\n\nHỏi: Biên bản hiện trường ghi nhận cặp tài liệu của anh còn trong phòng. Anh giải thích?\nĐáp: Có thể tôi để quên cặp trong lúc vội.\n\nHỏi: Anh có muốn bổ sung hay chỉnh sửa điểm nào không?\nĐáp: Không. Tôi đã trình bày theo những gì tôi nhớ.\n\nBiên bản được đọc lại cho người liên quan nghe, xác nhận và ký tên (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d12",
        title: "Hóa đơn mua gốm men ngọc (đối chiếu)",
        type: "receipt",
        chapter: 3,
        description: "Bản sao hóa đơn mua cổ vật và ghi chú đối chiếu giá do ông Đức yêu cầu lập.",
        content:
          "HÓA ĐƠN BÁN HÀNG (BẢN SAO - HƯ CẤU)\nCửa hàng: Gốm cổ An Phú (đối tác giao dịch qua Trương Minh Hải)\nNgày: 12/03/2024\nMặt hàng: Bộ gốm men ngọc (01 bộ)\nGiá ghi trên hóa đơn: 480.000.000 VNĐ\nNgười lập/đại diện giao dịch: Ngô Văn Khôi\n\nGHI CHÚ ĐỐI CHIẾU (bút mực đỏ, chữ ông Đức):\n- Chủ cửa hàng nói bán thật: 180.000.000 VNĐ.\n- Chênh lệch: 300.000.000 VNĐ.\n- Yêu cầu Khôi giải trình toàn bộ chứng từ liên quan.\n- Nếu không giải trình rõ: báo công an sáng 15/11.",
        evidenceIds: ["e6"],
      },
      {
        id: "d13",
        title: "Mảnh ghi tay đối soát tiền cổ vật",
        type: "handwriting",
        chapter: 3,
        description: "Mảnh giấy viết tay thu trong cặp tài liệu của Khôi (hư cấu).",
        content:
          "MẢNH GHI TAY (TRÍCH ẢNH CHỤP HỒ SƠ - HƯ CẤU)\n(Chữ viết tay, không ký tên)\n\n- Đợt men ngọc: lấy 300tr\n- Trả M.H 120 / giữ 180\n- Ông Đức hỏi hóa đơn -> nói \"phí vận chuyển + phục chế\"\n- Nếu đổi mã két thì xong\n\nGhi chú giám định sơ bộ: nét chữ có đặc điểm tương đồng với mẫu chữ ký/ghi chép của Ngô Văn Khôi (cần giám định chính thức).",
        evidenceIds: ["e11"],
      },
      {
        id: "d14",
        title: "Trích chat giao dịch với \"M.H\"",
        type: "chat",
        chapter: 3,
        description: "Bản in trích đoạn chat phục hồi bổ sung giữa Khôi và số của Trương Minh Hải.",
        content:
          "TRÍCH CHAT PHỤC HỒI BỔ SUNG (HƯ CẤU)\nKênh: Ứng dụng nhắn tin (mã trích xuất 114-CHAT-02)\nĐối tượng: Ngô Văn Khôi ↔ M.H (Trương Minh Hải)\n\n13/11 21:08  Khôi: Ông Đức bắt đầu soi lại hóa đơn men ngọc.\n13/11 21:10  M.H: Mày nói giá 480 là hợp lý, đừng để ông ấy gọi tao.\n14/11 08:31  Khôi: Ông đòi xem chứng từ gốc tối nay.\n14/11 08:33  M.H: Nếu ông mở két thì mày chết. Thu xếp đi.\n14/11 20:12  Khôi: Ông ấy biết rồi. Tối nay ông đòi mở két. (Đã trùng d6)\n\nGhi chú: Đoạn 14/11 20:12 trùng nội dung đã thu trong tài liệu d6.",
        evidenceIds: ["e6", "e10"],
      },
      {
        id: "d15",
        title: "Hóa đơn nhà thuốc Hòa Bình",
        type: "receipt",
        chapter: 4,
        description: "Hóa đơn bán lẻ thuốc tại nhà thuốc Hòa Bình, Đà Lạt (hư cấu).",
        content:
          "NHÀ THUỐC HÒA BÌNH (HƯ CẤU)\nĐịa chỉ: 7 Hai Bà Trưng, P.6, TP. Đà Lạt\nHÓA ĐƠN BÁN LẺ\nSố: HB-1411-208\nNgày: 14/11/2025  18:36\n\n1) Viên an thần doxylamine 25mg (vỉ 10 viên) x1  45.000đ\n2) Nước khoáng 500ml x1  10.000đ\n--------------------------------\nTổng: 55.000đ\nThu ngân: V.T.N\nGhi chú: Khách mua không lấy hóa đơn VAT, chỉ lấy biên lai.",
        evidenceIds: ["e12"],
      },
      {
        id: "d16",
        title: "Lời khai dược sĩ Vũ Thị Ngọc",
        type: "statement",
        chapter: 4,
        description: "Lời khai của dược sĩ ca tối tại nhà thuốc Hòa Bình (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI NHÂN CHỨNG\nSố: 114/LK-NT (hư cấu)\nThời gian: 16/11/2025 10:00\nNgười khai: Vũ Thị Ngọc, 34 tuổi, dược sĩ nhà thuốc Hòa Bình.\n\nHỏi: Chiều 14/11 chị có bán thuốc an thần cho ai không?\nĐáp: Có. Khoảng 18:35-18:40 có một người đàn ông đội mũ, đeo khẩu trang, mua một vỉ thuốc an thần và một chai nước. Người này nói mua cho người nhà mất ngủ.\n\nHỏi: Chị có nhớ đặc điểm người mua không?\nĐáp: Nam, khoảng 40 tuổi, dáng gầy, nói giọng miền Nam nhẹ. Tôi không nhớ rõ mặt vì khách đeo khẩu trang.\n\nHỏi: Khách có đưa giấy tờ hay tên không?\nĐáp: Không. Khách trả tiền mặt và rời đi ngay.\n\nHỏi: Nhà thuốc có camera không?\nĐáp: Có camera quầy thu ngân, tôi đã cung cấp cho cơ quan điều tra.",
        evidenceIds: ["e12"],
      },
      {
        id: "d17",
        image: "/img/can-phong-khoa-kin/doc-d17.png",
        title: "Trích xuất camera nhà thuốc Hòa Bình",
        type: "cctv",
        chapter: 4,
        description: "Trích xuất camera quầy nhà thuốc chiều 14/11 (hư cấu).",
        content:
          "TRÍCH XUẤT CAMERA (HƯ CẤU)\nNguồn: Camera quầy thu ngân nhà thuốc Hòa Bình\nThời gian: 14/11/2025\n\n18:36:12 - Một nam giới đội mũ lưỡi trai, khẩu trang y tế, áo khoác tối màu vào quầy.\n18:36:40 - Người này mua 01 vỉ thuốc an thần và 01 chai nước khoáng, trả tiền mặt.\n18:37:05 - Người này rời quầy, quay mặt tránh camera trần.\n\nGhi chú kỹ thuật: Không đủ góc mặt để nhận dạng chắc chắn bằng ảnh. Cần đối chiếu với lời khai và dữ liệu di chuyển.",
        evidenceIds: ["e13"],
      },
    ],
    evidence: [
      {
        id: "e1",
        label: "Lò sưởi gas vẫn bật",
        description:
          "Lò gas mini vẫn cháy ở mức nhỏ trong căn phòng kín, van bình gas gần cửa sổ còn mở, và máy đo CO báo mức rất cao ngay tại ngưỡng cửa. Đây là nguồn khí gây ngạt, nhưng một lò gas bật cả buổi chiều không tự nhiên gây ngạt nếu phòng còn thông thoáng. Cần có thứ gì đó khiến căn phòng trở nên kín hoàn toàn.",
        icon: "flame",
        sourceDocId: "d1",
        chapter: 1,
        pointValue: 30,
        critical: true,
        sourceExcerpt: "Lò sưởi gas trong phòng vẫn bật ở mức nhỏ khi lực lượng cứu hộ vào.",
      },
      {
        id: "e2",
        label: "Tách trà còn ấm",
        description:
          "Nạn nhân uống trà không lâu trước khi tử vong, ấm trà đặt trên đế giữ nhiệt nên nước vẫn còn ấm sáng hôm sau. Pháp y ghi nhận dấu hiệu thuốc an thần nồng độ thấp trong mẫu máu nhanh, và cặn trà đã được gửi giám định. Một người tỉnh táo khó có thể ngồi yên trong phòng đầy khí CO; tách trà có thể là cách làm nạn nhân mất khả năng phản ứng.",
        icon: "cup",
        sourceDocId: "d1",
        chapter: 1,
        pointValue: 15,
        sourceExcerpt: "Cạnh tay phải nạn nhân là một tách trà sứ còn khoảng một phần ba.",
      },
      {
        id: "e3",
        label: "Khăn ướt ở khe cửa",
        description:
          "Chiếc khăn tắm ướt được gấp dọc và đặt kín dưới khe cửa phía trong, cùng một sợi vải mỏng kẹt ở bản lề phụ. Việc bịt khe cửa trong khi lò gas đang cháy khiến khí CO không thể thoát ra ngoài. Một người đang ngạt thở sẽ không thể tự làm điều đó, và người định tự sát hay vô tình gặp tai nạn cũng không có lý do làm vậy.",
        icon: "cloth",
        sourceDocId: "d1",
        chapter: 1,
        pointValue: 35,
        critical: true,
        sourceExcerpt:
          "Một chiếc khăn ướt (khăn tắm trắng, gấp dọc) nằm sát chân cửa phía trong, lấp kín khe hở dưới cửa.",
      },
      {
        id: "e4",
        label: "Vết xước gần ổ khóa",
        description:
          "Vết xước nhỏ ở mép phải lỗ chìa, nông hơn các vết do dụng cụ thợ khóa và bám bụi đồng cũ, cho thấy có từ trước lúc thợ khóa đến. Hướng vết xước phù hợp với đầu chìa trượt khi tra vào ổ từ phía ngoài. Núm vặn mặt trong chỉ có vân tay nạn nhân, nên cửa không thể bị khóa từ trong bởi người khác.",
        icon: "key",
        sourceDocId: "d2p2",
        chapter: 1,
        pointValue: 35,
        critical: true,
        sourceExcerpt: "Hướng vết xước phù hợp với đầu chìa trượt khi tra chìa vội vào ổ từ phía ngoài.",
      },
      {
        id: "e5",
        label: "Kế hoạch đổi mã két",
        description:
          "Ông Đức ghi rõ 'Đổi mã két sắt tối nay' trong nhật ký và đã ghi sẵn mã mới ra giấy, nhưng chưa kịp cài đặt: núm mã két vẫn ở mã cũ. Ai đó biết mã cũ sẽ mất quyền tiếp cận két sắt ngay khi mã đổi, nên kẻ có động cơ cấp bách nhất là người cần lấy hoặc xóa thứ gì đó bên trong trước thời hạn đó.",
        icon: "safe",
        sourceDocId: "d3",
        chapter: 1,
        pointValue: 25,
        critical: true,
        sourceExcerpt: "Ghi chú lề trang: 'Đổi mã két sắt tối nay.'",
      },
      {
        id: "e6",
        label: "Mâu thuẫn 300 triệu với Khôi",
        description:
          "Ông Đức phát hiện Khôi thiếu 300 triệu, ghi chú chênh lệch giá hóa đơn gốm men ngọc (ghi 480, người bán nói chỉ nhận 180) và dặn 'nếu Khôi không giải trình được thì sáng mai báo công an'. Đây là động cơ rõ ràng và có thời hạn: Khôi chỉ còn đúng đêm 14/11 để hành động.",
        icon: "money",
        sourceDocId: "d3",
        chapter: 1,
        pointValue: 25,
        sourceExcerpt: "Nếu Khôi không giải trình được thì sáng mai báo công an.",
      },
      {
        id: "e7",
        label: "Khôi rời lúc 21:28 nhưng để cặp lại",
        description:
          "Camera ghi nhận Khôi đến có cặp, rời đi tay không và nhìn đồng hồ; cặp được tìm thấy trong phòng nạn nhân. Lời khai nói 'theo yêu cầu của ông', nhưng nhật ký của ông Đức không có yêu cầu nào như vậy. Chiếc cặp cho Khôi một lý do hợp lý để quay lại căn phòng vào sáng hôm sau, kể cả khi ông Đức đã chết.",
        icon: "camera",
        sourceDocId: "d4",
        chapter: 2,
        pointValue: 20,
        sourceExcerpt:
          "21:28 - CAM-04: Khôi ra khỏi phòng làm việc, đóng cửa, tay không cầm cặp, đi nhanh xuống cầu thang.",
      },
      {
        id: "e8",
        label: "Không ai ra vào cổng sau 21:28",
        description:
          "Không có ai ra hoặc vào cổng chính từ sau 21:28 đến 07:00 sáng hôm sau, và camera cổng sau đang hỏng. Nhưng chính việc Khôi rời đi đúng lúc 21:28 mới là điểm cần xem xét: thủ phạm chỉ cần có mặt trong phòng lúc nạn nhân còn sống, không cần ở đó khi nạn nhân chết.",
        icon: "gate",
        sourceDocId: "d4",
        chapter: 2,
        pointValue: 20,
        sourceExcerpt: "Không ghi nhận ai ra vào cổng sau 21:28 cho đến 07:00 sáng hôm sau.",
      },
      {
        id: "e9",
        label: "Khôi thừa nhận biết cửa khóa trái",
        description:
          "Trong lời khai, Khôi mô tả chính xác cơ chế ổ khóa (núm vặn bên trong, chìa bên ngoài) và thừa nhận giữ chìa dự phòng. Anh ta cũng khẳng định ông Đức 'sẽ tự khóa cửa', trong khi theo pháp y ông Đức đang mất dần ý thức vào lúc đó.",
        icon: "statement",
        sourceDocId: "d5",
        chapter: 2,
        pointValue: 15,
        sourceExcerpt: "Tôi biết. Ông ấy lúc nào cũng khóa trái khi làm việc buổi tối.",
      },
      {
        id: "e10",
        label: "Tin nhắn 'khóa trái không phải vấn đề'",
        description:
          "Tin nhắn bị xóa nhưng được phục hồi cho thấy Khôi và người đăng ký tên Trương Minh Hải (không phải Mai Anh như Khôi khai) bàn về việc vượt khóa trái bằng chìa dự phòng ngay trước thời điểm vụ việc xảy ra. Chuỗi tin nhắn trước đó còn cho thấy Khôi và người này có quan hệ làm ăn liên quan đến hàng cổ vật.",
        icon: "chat",
        sourceDocId: "d6",
        chapter: 2,
        pointValue: 30,
        critical: true,
        sourceExcerpt: "20:15 M.H: 'Khóa trái không phải vấn đề nếu anh còn chìa dự phòng.'",
      },
      {
        id: "e11",
        label: "Ghi tay đối soát tiền cổ vật",
        description:
          "Mảnh ghi tay trong cặp tài liệu của Khôi cho thấy việc ghi nhận chênh lệch tiền mua gốm men ngọc và lo ngại việc đổi mã két. Đây là dữ liệu bổ sung cho nghi vấn biển thủ, cần đối chiếu với hóa đơn và lời khai.",
        icon: "note",
        sourceDocId: "d13",
        chapter: 3,
        pointValue: 20,
        critical: false,
        sourceExcerpt: "Đợt men ngọc: lấy 300tr ... Nếu đổi mã két thì xong",
      },
      {
        id: "e12",
        label: "Hóa đơn thuốc an thần",
        description:
          "Hóa đơn nhà thuốc Hòa Bình ghi bán một vỉ thuốc an thần doxylamine 25mg chiều 14/11. Đây là manh mối về nguồn thuốc có thể liên quan đến chất an thần phát hiện trong mẫu máu/cặn trà, nhưng chưa xác định chắc chắn người mua.",
        icon: "pill",
        sourceDocId: "d15",
        chapter: 4,
        pointValue: 20,
        critical: false,
        sourceExcerpt: "1) Viên an thần doxylamine 25mg (vỉ 10 viên) x1  45.000đ",
      },
      {
        id: "e13",
        label: "Camera nhà thuốc: người mua thuốc che mặt",
        description:
          "Camera quầy nhà thuốc ghi nhận nam giới đội mũ, đeo khẩu trang mua thuốc an thần lúc 18:36 ngày 14/11 và quay mặt tránh camera. Hình ảnh chưa đủ nhận dạng nhưng củng cố mốc thời gian mua thuốc.",
        icon: "camera",
        sourceDocId: "d17",
        chapter: 4,
        pointValue: 15,
        critical: false,
        sourceExcerpt: "18:36:12 - Một nam giới đội mũ lưỡi trai, khẩu trang y tế, áo khoác tối màu vào quầy.",
      },
    ],
    dialogues: {
      s1: {
        suspectId: "s1",
        intro:
          "Huy bực bội, giọng cao hơn bình thường: 'Tôi là em trai ông ấy, sao tôi phải hại anh mình? Tôi nợ tiền thật, nhưng tôi không phải loại người đó.'",
        options: [
          {
            id: "s1q1",
            label: "Anh ở đâu lúc 22:00-23:00?",
            response: "Tôi xem TV ở phòng khách. Bà Hà có đi qua thấy tôi. Tôi chỉ rời đi vệ sinh một lần thôi.",
            revealNote: "Hà có thể xác nhận một phần alibi, nhưng 'chỉ một lần' cần đối chiếu với camera.",
          },
          {
            id: "s1q2",
            label: "Anh biết gì về di chúc?",
            response:
              "Ông ấy nói sẽ chia lại, nhưng tôi không biết chi tiết. Hai tuần trước tôi hỏi vay thêm, ông ấy bảo 'đừng trông chờ gì ở anh nữa'. Tôi nợ tiền thật, nhưng tôi không giết người.",
            revealNote: "Có động cơ tài chính nhưng chưa có cơ hội.",
          },
          {
            id: "s1q3",
            label: "Camera thấy anh lên hành lang tầng 2 lúc 22:10, anh làm gì ở đó?",
            response:
              "À... tôi lên hỏi anh Đức chuyện vay tiền lần nữa. Tôi gõ cửa hai lần, gọi mà không ai trả lời. Đèn vẫn sáng, tôi tưởng ông ấy giận không muốn gặp nên bỏ xuống. Tôi xin lỗi vì khai thiếu, tôi sợ bị nghi.",
            revealNote:
              "Huy khai thiếu khi nói chỉ rời phòng khách một lần, nhưng lời khai này xác nhận lúc 22:10 cửa đã khóa và ông Đức không phản ứng. Huy không có chìa và không vào được phòng.",
          },
          {
            id: "s1q4",
            label: "Anh có biết ai giữ chìa dự phòng phòng làm việc không?",
            response:
              "Anh Khôi giữ. Cả nhà đều biết. Tôi từng đùa là 'hai người đó như ruột thịt', nhưng giờ nghĩ lại thấy anh Khôi lúc nào cũng căng thẳng mấy hôm nay.",
            revealNote: "Huy nhận thấy Khôi bất thường trong những ngày gần đây.",
          },
        ],
      },
      s2: {
        suspectId: "s2",
        intro:
          "Mai Anh giữ giọng bình tĩnh nhưng ngón tay siết chặt: 'Cha tôi khắt khe, nhưng tôi không muốn ông ấy chết. Chúng tôi cãi nhau là vì ông ấy quá cố chấp.'",
        options: [
          {
            id: "s2q1",
            label: "Chị làm gì lúc 22:35?",
            response:
              "Tôi ra hành lang vì nghe có tiếng động, nhưng không vào phòng cha. Tôi thử tay nắm, cửa đã khóa. Tôi nghĩ cha lại đang làm việc và không muốn bị làm phiền nên quay về.",
            revealNote: "Mai Anh ở gần hiện trường nhưng không có công cụ vào phòng.",
          },
          {
            id: "s2q2",
            label: "Chị có biết về két sắt không?",
            response:
              "Biết. Cha tôi định đổi mã tối đó. Ông ấy không tin ai, kể cả tôi. Ông ấy luôn đổi mã mỗi khi nghi ngờ có chuyện gì.",
            revealNote: "Xác nhận thời điểm đổi mã két và rằng chuyện này không phải bí mật trong nhà.",
          },
          {
            id: "s2q3",
            label: "Anh Khôi nói anh ta nhắn tin với chị về két sắt, có đúng không?",
            response:
              "Không! Tôi có số Khôi nhưng chưa bao giờ nhắn tin về két sắt. Điện thoại tôi để im lặng từ khoảng 22:30 vì tôi mệt. Anh ta nói vậy là sai.",
            revealNote:
              "Mai Anh phủ nhận. Cần đối chiếu với tin nhắn phục hồi: số 'M.H' đăng ký tên người ngoài gia đình.",
          },
          {
            id: "s2q4",
            label: "Chị có mâu thuẫn gì với cha mình?",
            response:
              "Tôi muốn bán bớt vài món để mở triển lãm. Cha tôi nói tôi 'bán đi linh hồn của ba'. Một tuần trước ông dọa gạch tên tôi khỏi di chúc. Tôi giận, nhưng đó là cha tôi.",
            revealNote: "Có động cơ thừa kế nhưng không có dấu vết nào liên hệ cô với hiện trường.",
          },
        ],
      },
      s3: {
        suspectId: "s3",
        intro: "Khôi đổ mồ hôi dù trời lạnh: 'Tôi chỉ là trợ lý. Tôi đã về lúc 21:30, tôi không biết gì thêm.'",
        options: [
          {
            id: "s3q1",
            label: "Tại sao cặp tài liệu của anh ở trong phòng nạn nhân?",
            response: "À... ông ấy bảo tôi để lại để sáng xem. Tôi quên mang ra. Chuyện nhỏ thôi mà.",
            revealNote:
              "Lời giải thích yếu; nhật ký ông Đức không ghi yêu cầu nào như vậy. Cặp có thể là vật che giấu hành động và là lý do để quay lại phòng.",
          },
          {
            id: "s3q2",
            label: "Anh có chìa khóa dự phòng không?",
            response:
              "Có... nhưng tôi không dùng. Mọi người đều biết tôi giữ chìa dự phòng. Nó vẫn ở chỗ tôi, tôi có thể đưa cho các anh xem.",
            revealEvidenceIds: ["e10"],
            revealNote: "Khôi có phương tiện tiếp cận phòng khóa trái.",
          },
          {
            id: "s3q3",
            label: "Tin nhắn với M.H là gì?",
            response: "Tôi... tôi chỉ nói chuyện với Mai Anh. Cô ấy hỏi về két sắt thôi. Không liên quan đến cái chết!",
            revealNote:
              "Khôi khai M.H là Mai Anh và thừa nhận bàn về két sắt. Lời khai này mâu thuẫn với dữ liệu đăng ký số điện thoại và lời của Mai Anh.",
          },
          {
            id: "s3q4",
            label: "Ai pha trà cho ông Đức tối hôm đó?",
            response:
              "Bà Hà pha, để khay trước cửa phòng vì ông cấm vào. Tôi tiện đường bưng vào giúp. Tôi chỉ đặt lên bàn rồi ra thôi.",
            revealNote:
              "Khôi thừa nhận là người duy nhất chạm vào khay trà trước khi vào phòng. Lời này cần đối chiếu với lời khai của bà Hà.",
          },
          {
            id: "s3q5",
            label: "Khi anh rời đi, ông Đức có biểu hiện gì lạ không?",
            response:
              "Ông ấy hơi mệt, có vẻ buồn ngủ, nhưng ông ấy vốn hay làm việc muộn. Tôi nói chào rồi đi, ông chỉ gật đầu thôi.",
            revealNote:
              "Khôi vô tình mô tả đúng triệu chứng của thuốc an thần trước thời điểm bị ngạt khí, khi anh ta khai là đã rời đi.",
          },
        ],
      },
      s4: {
        suspectId: "s4",
        intro: "Bà Hà lo lắng, hai tay vặn vào nhau: 'Tôi chỉ làm việc thôi, tôi không biết chuyện lớn như vậy.'",
        options: [
          {
            id: "s4q1",
            label: "Cô có thấy ai tối qua?",
            response:
              "Tôi thấy anh Huy ngồi phòng khách. Còn anh Khôi rời đi sớm. Khoảng gần 22 giờ tôi nghe một tiếng động mạnh trên tầng, như tiếng ghế đổ hay cái gì nặng rơi xuống, tôi tưởng ông chủ làm rơi đồ.",
            revealNote:
              "Xác nhận Huy ở phòng khách và có tiếng động nặng khoảng 22:00, phù hợp lúc nạn nhân gục xuống do thuốc và khí CO.",
          },
          {
            id: "s4q2",
            label: "Cô có dọn phòng làm việc không?",
            response:
              "Không. Ông chủ cấm vào phòng làm việc sau 20:00. Chỉ anh Khôi mới được vào. Tôi chỉ để khay trà trước cửa.",
            revealNote: "Khôi có đặc quyền tiếp cận.",
          },
          {
            id: "s4q3",
            label: "Cô chuẩn bị trà lúc mấy giờ, và ai bưng vào phòng?",
            response:
              "Tôi pha lúc 20:45, để trên khay trước cửa phòng. Lúc tôi quay xuống thì thấy anh Khôi đi lên, nghĩ là anh bưng vào cho ông chủ. Sau đó tôi không lên lại.",
            revealNote: "Khôi là người duy nhất tiếp cận khay trà sau khi bà Hà pha xong và trước khi ông Đức uống.",
          },
          {
            id: "s4q4",
            label: "Cô có thấy chiếc khăn tắm trắng nào bị thiếu trong nhà không?",
            response:
              "Có. Sáng nay tôi thấy thiếu một chiếc khăn tắm trong tủ khăn ở tầng 2, cái màu trắng ông chủ hay dùng. Tôi tưởng ông mang vào phòng làm việc.",
            revealNote:
              "Chiếc khăn bịt khe cửa lấy từ tủ khăn tầng 2, người biết vị trí và có thể lấy mà không bị chú ý là người thường xuyên lên xuống tầng 2.",
          },
        ],
      },
      s5: {
        suspectId: "s5",
        intro: "Hải nói nhanh, giọng cảnh giác: 'Tôi mua bán cổ vật ở Sài Gòn. Anh Khôi làm giấy tờ với tôi thôi, chuyện trong nhà ông Đức tôi không biết.'",
        options: [
          {
            id: "s5q1",
            label: "Bộ gốm men ngọc tháng 3/2024 bán giá thật bao nhiêu?",
            response: "Bên tôi bán cho anh Khôi là 180 triệu. Hóa đơn bên họ ghi bao nhiêu thì tôi không ký vào đó.",
            revealNote: "Hải xác nhận giá thật 180 triệu, khớp ghi chú đối chiếu của ông Đức (d12).",
            revealEvidenceIds: ["e6"],
          },
          {
            id: "s5q2",
            label: "Tối 14/11 anh ở đâu?",
            response: "Tôi ở TP.HCM, tối có ăn với nhân viên cửa hàng. Sáng hôm sau tôi vẫn mở cửa hàng bình thường.",
            revealNote: "Alibi của Hải nằm ngoài Đà Lạt; không có dấu hiệu có mặt tại biệt thự.",
          },
          {
            id: "s5q3",
            label: "Vì sao anh nhắn 'Nếu ổng mở két thì mày chết. Thu xếp đi'?",
            response: "Tôi nhắn vậy vì sợ bị lôi vào ồn ào làm ăn. Tôi không bảo ai làm hại ông Đức. Tôi chỉ muốn Khôi tự xử lý chuyện giấy tờ.",
            revealNote: "Tin nhắn cho thấy Hải biết áp lực từ việc ông Đức sắp mở két, nhưng không phải bằng chứng có mặt tại hiện trường.",
            revealEvidenceIds: ["e10"],
          },
        ],
      },
      s6: {
        suspectId: "s6",
        intro: "Dược sĩ Ngọc căng thẳng: 'Tôi chỉ bán thuốc theo quy định. Nếu khách dùng sai thì tôi cũng không biết.'",
        options: [
          {
            id: "s6q1",
            label: "Chiều 14/11 có ai mua thuốc an thần không?",
            response: "Có. Khoảng 18 giờ hơn, một người đàn ông mua một vỉ doxylamine 25mg và một chai nước. Tôi có in biên lai.",
            revealNote: "Xác nhận mốc mua thuốc 18:36 ngày 14/11 (d15).",
            revealEvidenceIds: ["e12"],
          },
          {
            id: "s6q2",
            label: "Người mua có để lại tên hay giấy tờ không?",
            response: "Không. Người đó trả tiền mặt, đeo khẩu trang và mũ. Tôi không nhìn rõ mặt.",
            revealNote: "Danh tính người mua chưa được xác định từ lời khai của dược sĩ.",
          },
          {
            id: "s6q3",
            label: "Camera nhà thuốc có ghi lại gì?",
            response: "Camera quầy có ghi, nhưng góc cao và người đó quay mặt tránh ống kính. Tôi đã bàn giao trích xuất cho điều tra.",
            revealNote: "Camera xác nhận thời điểm mua thuốc nhưng không đủ để nhận dạng.",
            revealEvidenceIds: ["e13"],
          },
        ],
      },
    },
    board_rules: [
      {
        id: "b1",
        a: "e1",
        b: "e3",
        explanation:
          "Lò gas bật trong phòng kín và khăn ướt bịt khe cửa là hai chi tiết không thể xảy ra ngẫu nhiên cùng lúc. Lò gas tạo ra khí CO, còn khăn ướt ngăn khí thoát ra ngoài, biến một căn phòng sưởi ấm thành một buồng ngạt. Người bị ngạt không thể tự làm việc này, nên có ai đó cố ý giữ CO bên trong.",
        unlockNote: "Đây không phải tai nạn đơn thuần.",
        points: 50,
      },
      {
        id: "b2",
        a: "e4",
        b: "e10",
        explanation:
          "Vết xước ở ổ khóa phù hợp với việc ai đó dùng chìa từ phía ngoài để khóa cửa, và tin nhắn phục hồi cho thấy Khôi đã bàn với một người khác về chuyện 'khóa trái không phải vấn đề nếu còn chìa dự phòng'. Hai chi tiết khớp nhau: có người có chìa, biết cách vượt khóa trái, và đã để lại dấu vết.",
        unlockNote: "Hiện trường khóa kín đã bị dựng.",
        points: 70,
      },
      {
        id: "b3",
        a: "e5",
        b: "e6",
        explanation:
          "Ông Đức định đổi mã két ngay trong đêm 14/11 và đã phát hiện Khôi biển thủ 300 triệu, chuẩn bị báo công an vào sáng hôm sau. Khôi chỉ còn đúng một đêm để ngăn mã két bị đổi và hồ sơ sai phạm bị phơi bày. Động cơ vừa mạnh vừa có thời hạn.",
        unlockNote: "Khôi có động cơ mạnh nhất.",
        points: 40,
      },
      {
        id: "b4",
        a: "e7",
        b: "e8",
        explanation:
          "Khôi nói đã rời đi nhưng để cặp lại, và không ai ra vào cổng sau 21:28. Nghĩa là mọi thứ trong phòng đã được sắp đặt trước thời điểm đó: Khôi không cần có mặt khi ông Đức chết, chỉ cần đảm bảo ông không thể thoát ra. Chiếc cặp bỏ lại cũng cho anh ta lý do chính đáng để quay lại phòng sáng hôm sau.",
        unlockNote: "Khôi đã chuẩn bị hiện trường trước khi rời biệt thự.",
        points: 40,
      },
    ],
    timeline: [
      {
        id: "t1",
        label: "Ông Đức gặp luật sư sửa di chúc",
        time: "19:00",
        order: 1,
        detail:
          "Ông Đức chốt nội dung sửa di chúc và quyết định đổi mã két trong đêm, bắt đầu hành động trước khi ai kịp phản ứng.",
      },
      {
        id: "t2",
        label: "Khôi nhắn tin với M.H về két sắt và chìa khóa",
        time: "20:12",
        order: 2,
        detail:
          "Khôi báo cho Trương Minh Hải (M.H) rằng ông Đức đã biết và sẽ đổi mã két tối nay. Hải gợi ý còn cách dùng chìa dự phòng. Các tin nhắn sau đó bị xóa.",
      },
      {
        id: "t3",
        label: "Khôi vào phòng làm việc mang theo cặp",
        time: "20:55",
        order: 3,
        detail:
          "Khôi bưng khay trà do bà Hà pha (để ở cửa từ 20:45) vào phòng, đồng thời xách theo cặp tài liệu. Cuộc nói chuyện về khoản 300 triệu diễn ra trong khoảng thời gian này.",
      },
      {
        id: "t4",
        label: "Khôi rời biệt thự, để lại cặp tài liệu",
        time: "21:28",
        order: 4,
        detail:
          "Khôi rời phòng khi ông Đức đã bắt đầu buồn ngủ vì thuốc an thần, khăn đã đặt kín khe cửa, lò gas đã được chỉnh bật, và cửa bị khóa từ bên ngoài bằng chìa dự phòng.",
      },
      {
        id: "t5",
        label: "Ông Đức dần mất ý thức trong phòng kín (lò gas đang cháy)",
        time: "21:45",
        order: 5,
        detail:
          "Thuốc an thần khiến ông Đức không còn khả năng đứng dậy hay mở cửa, trong khi khí CO tích tụ nhanh trong căn phòng đã bị bịt kín.",
      },
      {
        id: "t6",
        label: "Nạn nhân tử vong do ngạt khí trong phòng bị bịt kín",
        time: "Khoảng 22:15",
        order: 6,
        detail:
          "Huy gõ cửa lúc 22:10 không ai đáp, Mai Anh thử tay nắm lúc 22:35: cả hai đều thấy cửa đã khóa. Bà Hà nghe tiếng động nặng khoảng 22:00.",
      },
      {
        id: "t7",
        label: "Người giúp việc phát hiện thi thể",
        time: "07:10 hôm sau",
        order: 7,
        detail:
          "Bà Hà gọi cửa không ai đáp, báo ông Huy, hai người gọi 113. Thợ khóa mở cửa lúc 07:42. Khôi dự định quay lại lấy cặp và hồ sơ trong két (còn mã cũ) vào sáng hôm đó.",
      },
    ],
    hints: [
      {
        id: "h1",
        level: 1,
        text: "Hãy nhìn kỹ khe cửa và ổ khóa: một căn phòng 'khóa kín' có thể được dựng từ bên ngoài. Hỏi bản thân: ai có thể khóa cửa này mà không phải ở bên trong phòng, và để lại dấu vết gì?",
        cost: 30,
        chapter: 1,
      },
      {
        id: "h2",
        level: 2,
        text: "So sánh thời điểm Khôi rời đi với món đồ anh ta để lại trong phòng, và với tình trạng của ông Đức khi đó. Nếu ông Đức còn tỉnh táo lúc 21:28, ai đã bịt khe cửa và vì sao ông không phản ứng?",
        cost: 60,
        chapter: 2,
      },
      {
        id: "h3",
        level: 3,
        text: "Khôi có động cơ (300 triệu, két sắp đổi mã), phương tiện (chìa dự phòng, khay trà, tủ khăn tầng 2), cơ hội (ở trong phòng đến 21:28) và đã bàn cách vượt khóa trái trong tin nhắn bị xóa. Hãy dùng bảng điều tra nối e4 với e10 và e7 với e8 để thấy cả kế hoạch.",
        cost: 100,
        chapter: 3,
      },
    ],
    verdict_rules: {
      culpritId: "s3",
      motiveKeywords: ["biển thủ", "300", "két", "tiền", "đổi mã", "tham ô", "hóa đơn", "nâng giá", "sổ sách"],
      methodKeywords: [
        "gas",
        "khí",
        "ngạt",
        "bịt khe",
        "khóa từ ngoài",
        "chìa dự phòng",
        "dựng hiện trường",
        "thuốc an thần",
        "thuốc ngủ",
        "pha vào trà",
        "khăn ướt",
      ],
      requiredEvidenceIds: ["e1", "e3", "e4", "e5", "e10"],
      minEvidenceToPass: 4,
      acceptedCulpritIds: ["s3"],
    },
    solution: {
      culpritId: "s3",
      culpritName: "Ngô Văn Khôi",
      motive:
        "Trong gần hai năm, Khôi nâng giá hóa đơn mua cổ vật và chuyển phần chênh lệch (khoảng 300 triệu đồng trong những khoản bị phát hiện) cho Trương Minh Hải, một người môi giới đồ cổ. Ông Đức phát hiện sai lệch giá hóa đơn gốm men ngọc, đã ghi sẵn ý định báo công an vào sáng 15/11 và định đổi mã két sắt, nơi lưu hồ sơ gốc có thể chứng minh toàn bộ việc làm giả hóa đơn. Khôi chỉ còn một đêm để ngăn ông Đức nói ra và để giữ quyền tiếp cận két bằng mã cũ.",
      method:
        "Khôi bưng khay trà do bà Hà pha vào phòng lúc 20:55 và cho thuốc an thần vào trà trong lúc nói chuyện về khoản 300 triệu. Khi ông Đức bắt đầu buồn ngủ, Khôi lấy chiếc khăn tắm trắng từ tủ khăn tầng 2 (trước đó đã mang theo hoặc lấy khi lên cầu thang), thấm ướt và bịt kín khe hở dưới cửa từ phía trong, đồng thời chỉnh lò gas và bình gas mini cho cháy liên tục. Anh để lại chiếc cặp tài liệu trong phòng làm lý do quay lại sáng hôm sau, rời đi lúc 21:28 và khóa cửa từ bên ngoài bằng chìa dự phòng, để lại vết xước nhỏ ở mép ổ khóa. Căn phòng trở thành buồng kín khóa trái, trong khi ông Đức không thể tự đứng dậy vì thuốc, và chết vì ngạt khí CO khoảng 22:15. Sáng hôm sau, nếu không ai kiểm tra kỹ, vụ việc sẽ bị coi là tai nạn do lò gas, còn Khôi có thể quay lại lấy cặp và truy cập két bằng mã cũ.",
      summary:
        "Khôi lợi dụng quyền tiếp cận, hiểu biết về cấu trúc căn phòng và niềm tin của ông Đức để biến một vụ giết người thành tai nạn ngạt khí trong phòng khóa kín. Kế hoạch gần như hoàn hảo, trừ ba điểm: chiếc cặp bị bỏ lại không có lý do trong nhật ký, vết xước nhỏ ở ổ khóa không khớp với dụng cụ thợ khóa, và tin nhắn bị xóa nhưng đã được phục hồi.",
      keyContradictions: [
        "Khôi nói rời lúc 21:30 theo yêu cầu của ông Đức nhưng để cặp tài liệu trong phòng, trong khi nhật ký của ông Đức không hề ghi yêu cầu đó.",
        "Khôi khẳng định ông Đức 'sẽ tự khóa cửa' nhưng pháp y xác định ông đang mất ý thức vì thuốc an thần vào lúc Khôi rời đi, và núm vặn mặt trong chỉ có vân tay nạn nhân từ trước đó.",
        "Tin nhắn phục hồi cho thấy Khôi biết rõ cách vượt khóa trái bằng chìa dự phòng và bàn bạc việc đó với một người ngoài gia đình.",
        "Khôi khai 'M.H' là Mai Anh, nhưng số điện thoại đăng ký tên Trương Minh Hải, và Mai Anh phủ nhận hoàn toàn.",
        "Vết xước ở ổ khóa chứng minh có tác động từ bên ngoài, không phải do thợ khóa.",
        "Khôi là người duy nhất chạm vào khay trà sau khi bà Hà pha xong và trước khi ông Đức uống.",
      ],
      evidenceExplanations: [
        { evidenceId: "e1", explanation: "Nguồn khí gây ngạt trong phòng kín." },
        {
          evidenceId: "e2",
          explanation:
            "Thuốc an thần trong trà làm ông Đức mất khả năng phản ứng khi khí CO tích tụ, giải thích vì sao không có dấu hiệu vật lộn hay cố thoát ra.",
        },
        { evidenceId: "e3", explanation: "Khăn ướt bịt khe cửa để giữ khí độc bên trong." },
        { evidenceId: "e4", explanation: "Dấu hiệu khóa cửa bị tác động từ bên ngoài bằng chìa." },
        {
          evidenceId: "e5",
          explanation:
            "Động cơ cấp bách: két sắp đổi mã, hồ sơ trong két có thể vạch trần Khôi, và mã cũ vẫn còn dùng được vì ông Đức chưa kịp đổi.",
        },
        {
          evidenceId: "e7",
          explanation: "Chiếc cặp bỏ lại là cái cớ để Khôi quay lại căn phòng vào sáng hôm sau mà không bị nghi ngờ.",
        },
        { evidenceId: "e10", explanation: "Bằng chứng liên hệ trực tiếp đến kế hoạch vượt khóa trái." },
      ],
      timelineExplanation:
        "Khôi nhắn tin với M.H lúc 20:12, vào phòng lúc 20:55 để đưa trà có thuốc và chuẩn bị hiện trường, rời đi lúc 21:28 và khóa cửa từ ngoài để tạo alibi. Ông Đức mất ý thức khoảng 21:45 và chết vì ngạt khí khoảng 22:15. Huy gõ cửa lúc 22:10 và Mai Anh thử tay nắm lúc 22:35 đều chỉ thấy cửa khóa, vô tình củng cố vẻ ngoài 'khóa kín từ bên trong'. Khôi dự định quay lại vào sáng hôm sau để lấy cặp và hồ sơ trong két.",
    },
  }),
  base({
    id: "case-002",
    slug: "tin-nhan-luc-02-17",
    code: "CASE-002",
    flowVersion: 2,
    cover_image: "/img/case2/thumbnail.png",
    thumb_image: "/img/case2/thumbnail.png",
    // Đoạn mở đầu đã được duyệt. Thiếu ảnh nền/âm thanh thì UI dùng nền tối và chạy im lặng.
    intro: {
      audioUrl: "/img/case2/intro.mp3",
      backgroundImage: "/img/case2/intro.png",
      captions: [
        { at: "00:00:00", text: "113 xin nghe, bạn đang cần hỗ trợ gì?" },
        { at: "00:00:03", text: "Xin chào, tôi muốn báo một việc khẩn cấp." },
        { at: "00:00:07", text: "Tôi đã gọi bạn tôi nhiều lần nhưng không liên lạc được." },
        { at: "00:00:10", text: "Tôi là hàng xóm. Tôi vừa đến trước cửa phòng." },
        { at: "00:00:13", text: "Tôi nghe có tiếng động lạ bên trong từ tối qua." },
        { at: "00:00:17", text: "Bạn bình tĩnh." },
        { at: "00:00:18", text: "Bạn cho biết địa chỉ và tình trạng hiện tại." },
        { at: "00:00:22", text: "Tôi đang ở chung cư The Vista. Cửa phòng vẫn khóa." },
        { at: "00:00:25", text: "Tôi nghĩ có chuyện không ổn, tôi đang đứng ở hành lang." },
        { at: "00:00:42", text: "Đi lên." },
        { at: "00:00:44", text: "Tôi đã vào trong, mọi người cũng vừa tới." },
        { at: "00:00:47", text: "Tôi nghĩ tình hình rất xấu, tôi không thấy phản ứng." },
        { at: "00:00:50", text: "Tôi vừa kiểm tra nhanh, có vẻ không còn dấu hiệu tỉnh táo." },
        { at: "00:00:56", text: "Tôi cũng vậy, tôi cũng hoảng lắm." },
        { at: "00:00:59", text: "Tôi không chắc chuyện gì đã xảy ra. Tôi nghe rất mờ..." },
        { at: "00:01:05", text: "Có người mới vào. Xin giữ hiện trường." },
        { at: "00:01:08", text: "Đừng chạm vào đồ vật." },
        { at: "00:01:10", text: "Chờ lực lượng chức năng tới." },
        { at: "00:01:14", text: "Giữ máy, chúng tôi đang cử người đến ngay." },
      ],
      sceneLabel: "Tổng đài 113 · 03/03, sáng sớm",
      lines: [
        { speaker: "Tổng đài 113", text: "113 xin nghe. Anh cần báo tin gì?" },
        {
          speaker: "Khoa",
          text: "Alo... tôi muốn báo một trường hợp khẩn cấp. Bạn tôi mất liên lạc, tôi vừa phát hiện anh ấy nằm bất tỉnh trong căn hộ.",
        },
        { speaker: "Trực ban", text: "Anh bình tĩnh. Anh cho tôi biết tên và địa chỉ nơi xảy ra sự việc." },
        { speaker: "Khoa", text: "Tôi là Khoa. Tôi đang ở chung cư The Vista, khu căn hộ... Bạn tôi tên Bảo." },
        { speaker: "Trực ban", text: "Anh đang ở trong căn hộ hay bên ngoài? Có ai khác ở đó không?" },
        { speaker: "Khoa", text: "Tôi đang ở trong căn hộ. Bảo vệ đang lên cùng tôi." },
        { speaker: "Trực ban", text: "Anh phát hiện tình trạng của bạn mình như thế nào?" },
        {
          speaker: "Khoa",
          text: "Tôi gọi Bảo mãi không được. Lần cuối tôi liên lạc với nó là lúc 02:17. Nó nhắn là đang mệt, bảo tôi đừng qua.",
        },
        { speaker: "Trực ban", text: "Sau tin nhắn đó, anh có liên lạc lại được lần nào không?" },
        {
          speaker: "Khoa",
          text: "Không. Tôi gọi liên tục nhưng không ai nghe máy. Tôi thấy có gì đó không ổn nên mới đến đây.",
        },
        { speaker: "Trực ban", text: "Anh đã vào trong căn hộ chưa? Người đó hiện có tỉnh táo không?" },
        { speaker: "Khoa", text: "Anh ấy nằm dưới sàn. Tôi gọi nhưng không thấy phản ứng." },
        {
          speaker: "Trực ban",
          text: "Tôi đã ghi nhận thông tin. Anh giữ nguyên hiện trường, đừng tự ý di chuyển đồ vật. Tôi sẽ điều phối lực lượng đến.",
        },
        { speaker: "Bảo vệ", text: "Anh Khoa... anh ơi..." },
        { speaker: "Khoa", text: "Sao vậy?" },
        { speaker: "Bảo vệ", text: "Anh ấy... hình như không còn thở." },
        { speaker: "Khoa", text: "Alo! Anh nghe thấy không? Gọi cấp cứu đi! Làm ơn!" },
        {
          speaker: "Trực ban",
          text: "Anh Khoa, giữ máy. Tôi sẽ phối hợp thông báo cấp cứu y tế. Anh đừng ngắt cuộc gọi.",
        },
        { speaker: "Khoa", text: "Anh ấy vừa còn nhắn tin với tôi... mới mấy tiếng trước thôi..." },
      ],
    },
    title: "Tin nhắn lúc 02:17",
    subtitle: "Một tin nhắn hẹn giờ đã tố cáo kẻ nói dối.",
    description:
      "Phan Gia Bảo, 27 tuổi, một tech reviewer có tiếng nói thẳng thắn, được phát hiện tử vong trong căn hộ tại The Vista, TP.HCM. Vụ việc xảy ra trong giai đoạn anh đang có nhiều hoạt động nghề nghiệp và va chạm quan điểm với những người xung quanh. Xung quanh Bảo có các mối quan hệ vừa hợp tác vừa xung đột: đồng sáng lập kênh, quản lý nhãn hàng, bạn cùng phòng cũ và bạn gái cũ. Mỗi người đều có một dạng liên hệ riêng với cuộc sống của Bảo, từ công việc đến sinh hoạt cá nhân. Một tin nhắn xuất hiện lúc 02:17 khiến mốc thời gian này trở thành điểm chú ý trong hồ sơ. Tuy nhiên, thời gian trong một vụ án không chỉ là con số trên màn hình điện thoại. Nó còn là lịch trình, di chuyển, thói quen và những gì được ghi nhận bởi các hệ thống khác nhau. Hồ sơ vụ án buộc điều tra viên phải bình tĩnh nhìn vào các nguồn thông tin song song thay vì tin vào một chi tiết nổi bật duy nhất. Căn hộ nơi xảy ra vụ việc là một không gian quen thuộc với nạn nhân, nhưng cũng là nơi có thể chứa nhiều lớp dấu vết. Lời khai của những người liên quan có thể nghe hợp lý ở lần đầu tiên. Nhưng khi đặt cạnh nhau, chúng có thể tạo ra khoảng trống cần được giải thích. Đây là vụ án về dữ liệu, thời gian và mức độ đáng tin của những gì con người kể lại.",
    location: "Căn hộ The Vista, TP.HCM",
    time_label: "02:17, 03/03/2026",
    difficulty: "easy",
    duration_minutes: 25,
    tags: ["tin nhắn", "alibi", "công nghệ"],
    sort_order: 90,
    is_featured: 1,
    briefing: {
      summary:
        "Phan Gia Bảo (27 tuổi), tech reviewer hoạt động tại TP.HCM, được phát hiện tử vong trong căn hộ của mình tại The Vista. Vụ việc được tiếp nhận vào rạng sáng 03/03/2026, với mốc 02:17 trở thành chi tiết được nhắc đến nhiều trong hồ sơ ban đầu. Bảo được biết đến với phong cách nhận xét thẳng, thường xuyên làm việc trong môi trường có áp lực từ nhãn hàng, khán giả và các cộng sự. Trước thời điểm xảy ra vụ việc, anh có những căng thẳng liên quan đến công việc và quan hệ cá nhân. Hồ sơ có bốn nhân vật liên quan gồm Lê Minh Khoa (đồng sáng lập kênh), Nguyễn Tố My (quản lý nhãn hàng), Đỗ Hữu Phúc (bạn cùng phòng cũ) và Vũ Lan Chi (bạn gái cũ). Mỗi người có vai trò khác nhau trong cuộc sống của Bảo và có lý do để bị cơ quan điều tra làm rõ. Tài liệu ban đầu gồm báo cáo hiện trường, trích xuất tin nhắn, báo cáo pháp y, dữ liệu camera hành lang, lời khai và hóa đơn khách sạn. Các tài liệu này cho thấy vụ án không thể được đọc chỉ bằng cảm giác. Điều tra viên cần phân biệt giữa thông tin có thể kiểm chứng và thông tin chỉ là lời kể. Một mốc thời gian có thể mở ra hướng điều tra, nhưng cũng có thể làm người đọc vội vàng kết luận. Vì vậy, bước đầu tiên là nắm chắc bối cảnh, con người và chuỗi tài liệu đang có. Chỉ sau đó mới nên đối chiếu từng lời khai với dữ liệu đi kèm.",
      mission: "Tìm kẻ đã tạo alibi giả bằng tin nhắn và xác định thủ phạm.",
      location: "Căn hộ The Vista, TP.HCM",
      timeLabel: "02:17, 03/03/2026",
      hook: "Đồng hồ có thể nói dối, nhưng dữ liệu thì không.",
    },
    victim: {
      name: "Phan Gia Bảo",
      age: 27,
      role: "Tech reviewer",
      bio: "Nổi tiếng thẳng thắn, sắp công bố video tố cáo một sản phẩm lừa đảo.",
      cause: "Chấn thương đầu do va đập",
      image: "/img/case2/Phan Gia Bảo.png",
    },
    chapters: [
      {
        id: "c1",
        order: 1,
        title: "Hiện trường sớm",
        objective: "Thu thập dữ liệu từ điện thoại và căn hộ.",
        briefingLine: {
          speaker: "Điều tra viên An",
          role: "Điều phối hiện trường",
          text: "Hiện trường đã khóa. Trước tiên, phân biệt dữ liệu cứng với lời đồn: xem hồ sơ ban đầu thực sự chứng minh được điều gì.",
        },
        fileBundles: [{ id: "b1", code: "C02-HS01", label: "Hồ sơ hiện trường ban đầu", docIds: ["d1", "d1p1", "d1p2", "d2", "d3"] }],
        unlocks: { docIds: ["d1", "d1p1", "d1p2", "d2", "d3"], suspectIds: [], board: true, notebook: true, hints: true },
        gate: {
          readDocIds: ["d1", "d1p1", "d1p2", "d2", "d3"],
          task: {
            id: "c1_task_audit",
            type: "audit_stamps",
            stage: 1,
            speaker: "Điều tra viên An",
            speakerRole: "Điều phối hiện trường",
            title: "NHẬN ĐỊNH",
            subtitle: "Rà soát dữ liệu cứng trong hồ sơ hiện trường ban đầu",
            hint: "Đọc kỹ d2: tin 02:17 là tin hẹn giờ tạo lúc 22:41; hồ sơ chưa xác định ai đã tạo tác vụ này.",
            penalty: 60,
            options: [
              { id: "n1", label: "Sau 21:05, cửa căn 1804 không ghi nhận thêm lượt quét vân tay nào." },
              { id: "n2", label: "Tin nhắn 02:17 được gõ và gửi ngay tại thời điểm 02:17." },
              { id: "n3", label: "Phúc rời tầng 18 lúc 21:48." },
              { id: "n4", label: "Tác vụ hẹn giờ gửi tin nhắn 02:17 do một người khác ngoài Bảo tạo ra." },
            ],
            answer: { n1: "proven", n2: "refuted", n3: "proven", n4: "unknown" },
          },
        },
      },
      {
        id: "c2",
        order: 2,
        title: "Alibi",
        objective: "Đối chiếu lời khai với dữ liệu khách sạn và camera.",
        briefingLine: {
          speaker: "Điều tra viên An",
          role: "Điều phối hiện trường",
          text: "Có người đến cửa lúc 22:20. Đừng kết luận vội — ghép dấu chân di chuyển với lời khai và log khách sạn.",
        },
        transition: {
          timeLabel: "TRƯA 03/03/2026 · CĂN 1804, CHUNG CƯ THE VISTA",
          title: "TIN NHẮN CHƯA PHẢI LỜI THÚ TỘI",
          narrative: "Dữ liệu khóa cửa, camera và nhật ký bảo vệ cho thấy Phúc có mặt tại tầng 18 nhưng rời đi trước khung nghi vấn. Tin nhắn 02:17 là tin hẹn giờ tạo lúc 22:41, nên nội dung tin không tự chứng minh ai còn sống lúc 02:17.",
          highlight: "Tin nhắn 02:17 là tin hẹn giờ (tạo 22:41), không phải bằng chứng Bảo còn sống sau nửa đêm.",
          nextLead: "Đối chiếu người xuất hiện lúc 22:20 với lời khai và log khách sạn để kiểm tra alibi.",
          explain: "Chặng 1: Khóa điện tử không có lượt quét sau 21:05; Phúc rời tầng 18 lúc 21:48 (d1). D2 cho thấy tin 02:17 là tin hẹn giờ, tạo lúc 22:41, gửi qua wifi nhà. Hồ sơ hiện trường chưa đủ để kết luận ai là người tạo tác vụ hẹn giờ.",
          backgroundImage: "/img/case2/transition-c2.png",
        },
        fileBundles: [{ id: "b2", code: "C02-HS02", label: "Camera & lời khai", docIds: ["d4", "d5", "d6"] }],
        unlocks: {
          docIds: ["d4", "d5", "d6"],
          suspectIds: ["s1", "s2", "s3", "s4"],
          board: true,
          notebook: true,
          hints: true,
        },
        gate: {
          readDocIds: ["d4", "d5", "d6"],
          question: {"id":"c2_q1","prompt":"Manh mối nào làm alibi khách sạn của Tố My bị lung lay?","options":[{"id":"o0","label":"Log khách sạn cho thấy Tố My rời phòng từ 21:40 đến 03:10"},{"id":"o1","label":"Tin nhắn lúc 02:17 là do lỗi đồng hồ điện thoại"},{"id":"o2","label":"Camera hành lang không hoạt động cả đêm"}],"correctOptionId":"o0"},
          task: {
            id: "c2_task_pair",
            type: "contradiction_pair",
            stage: 2,
            speaker: "Điều tra viên An",
            speakerRole: "Điều phối hiện trường",
            title: "Hai tài liệu nào cho thấy lời khai “không rời phòng từ 1:00 đến sáng” của Tố My không khớp dữ liệu lưu trú?",
            subtitle: "Đối chiếu lời khai của Tố My với hóa đơn và log thẻ thang máy phòng 705.",
            hint: "Log thẻ thang máy trong hóa đơn d6 ghi Tố My xuống sảnh lúc 21:40 và chỉ lên lại tầng 7 lúc 03:10.",
            penalty: 75,
            badge: "VẬT CHỨNG",
            options: [
              { id: "d4",
              image: "/img/tin-nhan-luc-02-17/doc-d4.png", label: "Camera hành lang", docId: "d4", code: "C02-TL04" },
              { id: "d5", label: "Lời khai của Tố My", docId: "d5", code: "C02-TL05" },
              { id: "d6", label: "Hóa đơn khách sạn", docId: "d6", code: "C02-TL06" },
            ],
            answer: ["d5", "d6"],
          },
        },
      },
      {
        id: "c3",
        order: 3,
        title: "Đường đi đêm đó",
        objective: "Đối chiếu chuyến xe, lời khai lễ tân và camera khách sạn để xác định My đã rời khách sạn và đi đâu.",
        briefingLine: {
          speaker: "Điều tra viên An",
          role: "Điều phối hiện trường",
          text: "Alibi trên lời khai chưa đủ. Hãy lần đường đi thật của Tố My đêm đó.",
        },
        transition: {
          timeLabel: "CHIỀU 03/03/2026 · PHÒNG HỒ SƠ THE VISTA",
          title: "ALIBI CÓ KHE HỞ",
          narrative: "Camera hành lang ghi một người áo khoác sáng màu vào căn 1804 lúc 22:20 và rời đi 22:52. Trong khi đó lời khai của Tố My nói không rời phòng khách sạn từ 1:00 đến sáng.",
          highlight: "Log thẻ thang máy khách sạn cho thấy Tố My xuống sảnh 21:40 và chỉ lên lại 03:10.",
          nextLead: "Chốt chuỗi di chuyển thực tế bằng chuyến xe, lễ tân và camera cổng phụ khách sạn.",
          explain: "Chặng 2: D5 ghi Tố My khai 'ở khách sạn... không rời phòng từ 1:00 đến sáng'. D6 (log thẻ thang máy phòng 705) ghi xuống sảnh 21:40 và lên lại 03:10. Hai dữ liệu này mâu thuẫn trực tiếp với alibi.",
          backgroundImage: "/img/case2/transition-c3.png",
        },
        fileBundles: [{ id: "b3", code: "C02-HS03", label: "Di chuyển & camera khách sạn", docIds: ["d12", "d13", "d16"] }],
        unlocks: { docIds: ["d12", "d13", "d16"], suspectIds: ["s1","s2","s3","s4","s5","s6"], board: true, notebook: true, hints: true },
        gate: {
          readDocIds: ["d12", "d13", "d16"],
          question: {"id":"c3_q1","prompt":"Dữ liệu nào cho thấy My thực sự rời khách sạn trước 22:00?","options":[{"id":"o0","label":"Biên nhận xe và camera cổng phụ ghi đón khách nữ áo sáng lúc 21:50 / ra cổng 21:38"},{"id":"o1","label":"Tin nhắn 02:17 chứng minh My ở khách sạn"},{"id":"o2","label":"Lời khai của Lan Chi"}],"correctOptionId":"o0"},
          task: {
            id: "c3_task_audit",
            type: "audit_stamps",
            stage: 3,
            speaker: "Điều tra viên An",
            speakerRole: "Điều phối hiện trường",
            title: "NHẬN ĐỊNH",
            subtitle: "Đối chiếu chuyến xe, lễ tân và camera cổng phụ khách sạn Hoàng Yến",
            hint: "D13 xác nhận My rời quầy 21:35-21:40; D16 thấy ra cổng phụ 21:38; D12 là chuyến xe 21:50. Không có bằng chứng nhận dạng khuôn mặt 100% từ camera.",
            penalty: 60,
            options: [
              { id: "n1", label: "Lễ tân thấy khách phòng 705 rời quầy khoảng 21:35–21:40." },
              { id: "n2", label: "Camera cổng phụ ghi một phụ nữ áo khoác sáng ra lúc 21:38." },
              { id: "n3", label: "Camera cổng phụ đã nhận dạng rõ khuôn mặt là Nguyễn Tố My." },
              { id: "n4", label: "Biên nhận chuyến xe ghi đón khách nữ áo sáng lúc 21:50 đi về gần The Vista." },
            ],
            answer: { n1: "proven", n2: "proven", n3: "unknown", n4: "proven" },
          },
        },
      },
      {
        id: "c4",
        order: 4,
        title: "Động cơ và mảnh ghép cuối",
        objective: "Ghép động cơ bị dồn ép với mảnh ghi tay và dữ liệu số để chốt chuỗi hành vi.",
        briefingLine: {
          speaker: "Điều tra viên An",
          role: "Điều phối hiện trường",
          text: "Đường đi đã lộ. Giờ xác định động cơ và chuỗi hành vi dựng alibi.",
        },
        transition: {
          timeLabel: "TỐI 03/03/2026 · PHÒNG HỒ SƠ THE VISTA",
          title: "ĐƯỜNG ĐI KHỚP VỚI CAMERA",
          narrative: "Lễ tân, camera cổng phụ và biên nhận xe cho thấy khách nữ áo sáng rời khách sạn lúc 21:38-21:50 và quay lại gần 03:09. Khung giờ này khớp với camera hành lang The Vista.",
          highlight: "My có cửa sổ di chuyển thực tế trùng với thời điểm người áo sáng xuất hiện tại căn 1804.",
          nextLead: "Mở hồ sơ động cơ và mảnh ghi tay để chốt hành vi.",
          explain: "Chặng 3: D13, D16, D12 cho thấy My rời khách sạn lúc ~21:38, đi xe 21:50, đến gần The Vista 22:06; camera hành lang thấy người áo sáng vào 22:20 và rời 22:52; D16 thấy quay lại khách sạn 03:08:52.",
          backgroundImage: "/img/case2/transition-c2.png",
        },
        fileBundles: [{ id: "b4", code: "C02-HS04", label: "Động cơ & dữ liệu số", docIds: ["d7", "d8", "d9", "d10", "d11", "d14", "d15"] }],
        unlocks: { docIds: ["d7","d8","d9","d10","d11","d14","d15"], suspectIds: ["s1","s2","s3","s4","s5","s6"], board: true, notebook: true, hints: true },
        gate: {
          readDocIds: ["d14", "d15"],
          question: {"id":"c4_q1","prompt":"Bằng chứng nào cho thấy động cơ cấp bách của My?","options":[{"id":"o0","label":"Bảo nói sẽ gặp luật sư sáng mai và My xin 'một đêm thôi'"},{"id":"o1","label":"Bảo đi chơi game lúc 21:00"},{"id":"o2","label":"Khoa rời tòa nhà lúc 21:50"}],"correctOptionId":"o0"},
          task: {
            id: "c4_task_pair",
            type: "contradiction_pair",
            stage: 4,
            speaker: "Điều tra viên An",
            speakerRole: "Điều phối hiện trường",
            title: "Hai tài liệu nào ghép thành chuỗi 'bị dồn ép' và 'lên lịch hành động'?",
            subtitle: "Một bên là áp lực từ vụ đối soát doanh thu, một bên là mảnh ghi tay các mốc hành động.",
            hint: "Chat d14 cho thấy My bị dồn vào đường cùng; mảnh ghi tay d15 có các mốc 21:40 / 22:20 / xóa lịch gửi / 03:10.",
            penalty: 75,
            badge: "DỮ LIỆU",
            options: [
              { id: "d14", label: "Trích chat My và Bảo/nhãn hàng", docId: "d14", code: "C02-TL14" },
              { id: "d15", label: "Mảnh ghi tay trong túi áo khoác", docId: "d15", code: "C02-TL15" },
              { id: "d7", label: "Mẩu tin địa phương", docId: "d7", code: "C02-TL07" },
              { id: "d8",
              image: "/img/tin-nhan-luc-02-17/doc-d8.png", label: "Nhật ký bảo vệ tòa nhà", docId: "d8", code: "C02-TL08" },
            ],
            answer: ["d14", "d15"],
          },
        },
      },
      {
        id: "c5",
        order: 5,
        title: "Kết luận",
        objective: "Chốt thủ phạm, động cơ và chuỗi hành vi.",
        briefingLine: {
          speaker: "Điều tra viên An",
          role: "Điều phối hiện trường",
          text: "Đủ mảnh ghép để chốt hồ sơ. Chỉ kết luận điều có bằng chứng đứng vững.",
        },
        transition: {
          timeLabel: "ĐÊM 03/03/2026 · PHÒNG HỒ SƠ THE VISTA",
          title: "MỘT ĐÊM ĐỂ DỰNG ALIBI",
          narrative: "Chuỗi dữ liệu cho thấy My rời khách sạn, có mặt tại The Vista đúng khung giờ tử vong, rồi quay lại khách sạn. Tin nhắn hẹn giờ tạo cảm giác nạn nhân còn sống sau nửa đêm.",
          highlight: "Không phải tin nhắn 02:17, mà là chuỗi di chuyển + hẹn giờ mới là bằng chứng quan trọng.",
          nextLead: "Lập báo cáo kết luận cuối cùng.",
          explain: "Chặng 4: D14 cho thấy động cơ cấp bách (Bảo hẹn gặp luật sư sáng mai). D15 là mảnh ghi tay với các mốc trùng khớp hành vi. D4/D6/D12/D13/D16 khớp chuỗi di chuyển. D2 cho thấy tin hẹn giờ tạo 22:41.",
          backgroundImage: "/img/case2/transition-c3.png",
        },
        unlocks: { docIds: [], suspectIds: ["s1","s2","s3","s4","s5","s6"], board: true, timeline: true, report: true, notebook: true, hints: true },
        gate: {},
      },    ],
    suspects: [
      {
        id: "s1",
        name: "Lê Minh Khoa",
        avatar: "/img/case2/Lê Minh Khoa.png",
        age: 31,
        role: "Đồng sáng lập kênh",
        bio: "Đồng sáng lập kênh với Bảo, mâu thuẫn về tiền quảng cáo và quyền kiểm soát kênh. Có mặt tại tầng 18 nhưng rời trước khung tử vong.",
        alibi: "Có mặt ở tầng 18 từ 21:20 đến 21:48 rồi rời đi. Nhật ký bảo vệ xác nhận ra cổng lúc 21:50.",
        motive: "Bảo có ý định tách kênh và giữ phần lớn hợp đồng quảng cáo.",
        traits: ["nóng tính", "thẳng thắn", "thiếu kiên nhẫn"],
      },
      {
        id: "s2",
        name: "Nguyễn Tố My",
        avatar: "/img/case2/Nguyễn Tố My.png",
        age: 28,
        role: "Quản lý nhãn hàng",
        bio: "Phụ trách nhãn hàng cho kênh. Bị Bảo phát hiện làm sai lệch báo cáo doanh thu và đe công khai. Quen dùng điện thoại của Bảo để đăng bài hộ.",
        alibi: "Khai nhận ở khách sạn từ 22:00 đến sáng hôm sau và không quay lại căn hộ.",
        motive: "Bị vạch trần ăn chặn tiền quảng cáo và có thể mất sự nghiệp.",
        traits: ["điềm tĩnh", "tính toán", "kiểm soát cảm xúc"],
      },
      {
        id: "s3",
        name: "Đỗ Hữu Phúc",
        avatar: "/img/case2/Đỗ Hữu Phúc.png",
        age: 30,
        role: "Bạn cùng phòng cũ",
        bio: "Bạn cùng phòng cũ của Bảo, đến lấy đồ tối 02/03. Có tranh chấp tiền đặt cọc nhưng không có dấu hiệu quay lại sau 21:48.",
        alibi: "Đến căn hộ lúc 20:10 để lấy đồ và rời đi khoảng 21:45-21:48.",
        motive: "Tranh chấp tiền đặt cọc và vật dụng cá nhân.",
        traits: ["rụt rè", "dễ căng thẳng", "ngại va chạm"],
      },
      {
        id: "s4",
        name: "Vũ Lan Chi",
        avatar: "/img/case2/Vũ Lan Chi.png",
        age: 26,
        role: "Bạn gái cũ",
        bio: "Bạn gái cũ của Bảo, chia tay một tháng trước. Không có dữ liệu hiện diện tại The Vista trong khung giờ vụ án.",
        alibi: "Ở nhà riêng tại Thảo Điền, không đến khu vực The Vista.",
        motive: "Mâu thuẫn chia tay và cảm giác bị bỏ rơi.",
        traits: ["cảm xúc", "bộc trực", "nhạy cảm"],
      },
      {
        id: "s5",
        name: "Lưu Ngọc Hà",
        avatar: "/img/case2/Lưu Ngọc Hà.png",
        age: 27,
        role: "Lễ tân ca đêm khách sạn Hoàng Yến",
        bio: "Trực ca đêm, xác nhận My rời quầy khoảng 21:35-21:40 và quay lại gần 03:00 sáng.",
        alibi: "Trực quầy lễ tân khách sạn Hoàng Yến từ 22:00 đến 06:00.",
        motive: "Không có mâu thuẫn với nạn nhân.",
        traits: ["cẩn thận", "nghiệp vụ", "thận trọng"],
      },
      {
        id: "s6",
        name: "Đặng Văn Lộc",
        avatar: "/img/case2/Đặng Văn Lộc.png",
        age: 34,
        role: "Tài xế công nghệ",
        bio: "Tài xế nhận cuốc đón khách nữ áo sáng tại cổng phụ khách sạn Hoàng Yến lúc 21:50 đi về gần The Vista.",
        alibi: "Đang chạy xe theo lịch ứng dụng tại khu Quận 2/Thảo Điền.",
        motive: "Không có liên hệ cá nhân với nạn nhân.",
        traits: ["thực tế", "ít nói", "quan sát nhanh"],
      }
    ],
    documents: [
      {
        id: "d1",
        
        code: "C02-TL01",
        title: "Báo cáo hiện trường",
        type: "report",
        chapter: 1,
        description: "Hiện trường căn hộ.",
        content: `Số: 0303/BC-HT (hư cấu)
Thời điểm lập: 09:15 ngày 03/03/2026
Địa điểm: căn 1804, chung cư The Vista
Người báo tin: bảo vệ tòa nhà, sau khi bạn của nạn nhân gọi nhiều lần không được.

I. Hiện trường
Phan Gia Bảo nằm gần bàn làm việc, đầu cạnh góc bàn đá. Ghế làm việc đổ nghiêng. Đèn quay phim đã tắt, máy ảnh còn trên chân máy, không gắn thẻ nhớ.
Trên bàn bếp có hai hộp cơm đã mở, một lon nước tăng lực và hóa đơn giao đồ ăn.
Điện thoại của Bảo nằm trên sofa, đang cắm sạc, màn hình mở ứng dụng chat.
Cạnh cửa ra vào có một thùng giấy đựng quần áo cũ.

II. Cửa ra vào
Không thấy dấu cạy phá cửa hoặc khóa. Khóa chỉ lưu lượt quét vân tay từ bên ngoài. Mở cửa bằng tay nắm từ bên trong không được lưu.
Lượt quét trong ngày 02/03: 20:12 (Bảo); 21:05 (Phúc). Sau 21:05 không có lượt quét nào.
Đối chiếu nhanh camera: Phúc rời tầng 18 lúc 21:48.

III. Ghi nhận khác
Ví và laptop còn nguyên. Ban công đóng, chốt trong.`,
        evidenceIds: ["e1", "e2"],
      },

            {
        id: "d1p1",
        title: "Ảnh hiện trường",
        type: "photo",
        chapter: 1,
        description: "",
        image: "/img/tin-nhan-luc-02-17/doc-d1.png",
        content: "-",
      },
      {
        id: "d1p2",
        title: "Ảnh hiện trường",
        type: "photo",
        chapter: 1,
        description: "",
        image: "/img/tin-nhan-luc-02-17/doc-d1b.png",
        content: "-",
      },
{
        id: "d2",
        code: "C02-TL02",
        title: "Trích xuất tin nhắn",
        type: "message",
        chapter: 1,
        description: "Hội thoại giữa Bảo và Khoa.",
        content: `Thiết bị: điện thoại của Bảo. Ngày 02/03 đến 03/03.

18:47 Khoa: Chia doanh thu tháng này tính sao đây?
18:55 Bảo: Để sau video này đã.
18:56 Khoa: Lần nào cũng để sau.
19:30 Bảo: Cuối tuần nói. Đang chạy xe.
20:21 Khoa: Thumbnail bản 2 ổn hơn á.
20:24 Bảo: Ừ lấy bản 2
20:25 Bảo: Video kia tao đăng thứ 6, khỏi cản
02:17 Bảo: Mai nói chuyện nha, đang mệt. Đừng qua đây.

Chi tiết tin 02:17
Trạng thái: đã gửi qua wifi nhà
Loại: tin hẹn giờ
Tạo lúc: 22:41 ngày 02/03`,
        evidenceIds: ["e3", "e4"],
      },

      {
        id: "d3",
        code: "C02-TL03",
        title: "Báo cáo pháp y",
        type: "report",
        chapter: 1,
        description: "Kết quả khám nghiệm sơ bộ.",
        content:
          'CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nCỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc\n\nBÁO CÁO PHÁP Y\nSố: CASE-002-HS (hư cấu)\nThời gian lập: 11:30 ngày 03/03/2026\nĐịa điểm lập: Trung tâm pháp y (hư cấu)\nCán bộ giám định: Tổ pháp y hiện trường (hư cấu)\n\nI. Thông tin hồ sơ\n- Nạn nhân: Phan Gia Bảo (nam, 27 tuổi).\n- Căn cứ: biên bản khám nghiệm hiện trường tại căn 1804, chung cư The Vista và mẫu thu giữ tại hiện trường.\n\nII. Nội dung ghi nhận\nKết quả khám nghiệm sơ bộ nạn nhân Phan Gia Bảo (nam, 27 tuổi):\n\n"1. Thời gian tử vong ước tính: 22:00-23:00 ngày 02/03.\nNguyên nhân sơ bộ: chấn thương đầu do va đập mạnh.\nKhông đủ dấu hiệu cho thấy tự ngã đơn thuần.\nTrên điện thoại nạn nhân có tác vụ hẹn giờ gửi tin nhắn lúc 02:17 (đã gửi)."\n\nIII. Ý nghĩa điều tra ban đầu\n- Mốc tử vong ước tính 22:00-23:00 ngày 02/03 cần được đối chiếu với dữ liệu camera, lịch sử thiết bị và lời khai.\n- Việc điện thoại có tác vụ hẹn giờ gửi tin nhắn lúc 02:17 được ghi nhận như một dữ liệu kỹ thuật cần đối chiếu, không thay cho mốc tử vong.\n\nGHI CHÚ:\n- Tài liệu được lập trong khuôn khổ hồ sơ vụ án, chỉ dùng cho mục đích điều tra/giảng dạy (hư cấu).\n- Các thông tin thời gian, địa điểm, nhân sự được ghi nhận theo nguồn tài liệu hiện có.\n\nBiên bản/tài liệu lập theo quy trình, phục vụ công tác điều tra (hư cấu).',
        evidenceIds: ["e5"],
      },

      {
        id: "d4",
        code: "C02-TL04",
        title: "Camera hành lang",
        type: "report",
        chapter: 2,
        description: "Camera tầng 18.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nCỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc\n\nTRÍCH XUẤT CAMERA HÀNH LANG\nSố: CASE-002-HS (hư cấu)\nNguồn: Camera hành lang tầng 18, chung cư The Vista\nThời gian trích xuất: 02/03/2026\nĐơn vị trích xuất: Ban quản lý tòa nhà phối hợp điều tra (hư cấu)\n\nI. Phạm vi trích xuất\n- Vị trí camera: hành lang tầng 18, hướng đi từ thang máy khu B về dãy căn hộ.\n- Mục đích: đối chiếu người ra vào gần cửa căn 1804 trong tối 02/03/2026.\n\nII. Nội dung ghi nhận\n22:20  Một người đội mũ, áo khoác sáng màu, che mặt, ra từ thang máy khách. Người này gõ cửa 1804. Cửa mở từ bên trong, người này bước vào.\n22:52  Người này ra khỏi căn 1804, mang theo một túi nhỏ, tự khép cửa.\n\nIII. Ghi nhận kỹ thuật\nGhi nhận bổ sung: Hình ảnh mờ, chưa xác định danh tính bằng mắt thường; cần đối chiếu thêm dữ liệu liên quan.\n- Chất lượng hình ảnh chịu ảnh hưởng bởi góc đặt camera và điều kiện ánh sáng hành lang.\n- Bản trích xuất được lưu kèm mã thời gian để phục vụ đối chiếu với lời khai và dữ liệu khác.\n\nGHI CHÚ:\n- Tài liệu được lập trong khuôn khổ hồ sơ vụ án, chỉ dùng cho mục đích điều tra/giảng dạy (hư cấu).\n- Các thông tin thời gian, địa điểm, nhân sự được ghi nhận theo nguồn tài liệu hiện có.\n\nBiên bản/tài liệu lập theo quy trình, phục vụ công tác điều tra (hư cấu).",
        evidenceIds: ["e6", "e7"],
      },

      {
        id: "d5",
        code: "C02-TL05",
        declarantId: "s2",
        title: "Lời khai của Tố My",
        type: "statement",
        chapter: 2,
        description: "Ghi tại cơ quan điều tra.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI / TƯỜNG TRÌNH\nSố: CASE-002-LK (hư cấu)\nLời khai của Nguyễn Tố My\nThời gian: 15:00 ngày 03/03/2026\nĐịa điểm: Cơ quan điều tra (hư cấu)\nNgười khai: Nguyễn Tố My (quản lý nhãn hàng)\nCán bộ ghi lời khai: Điều tra viên (hư cấu)\n\nI. Thông tin người khai\n- Họ tên: Nguyễn Tố My.\n- Vai trò liên quan: quản lý nhãn hàng, có liên hệ công việc với nạn nhân Phan Gia Bảo.\n\nII. Nội dung hỏi - đáp\nHỏi: Anh/Chị vui lòng trình bày rõ những gì mình biết liên quan vụ việc.\nĐáp: Tôi ở khách sạn quận 1 từ tối 02/03. Tôi mệt nên ngủ sớm, không rời phòng từ 1:00 đến sáng. Tôi có nhận cuộc gọi từ Bảo lúc 22:05 nhưng không nghe máy. Tôi không liên quan việc anh ấy gặp nạn.\n\nHỏi: Anh/Chị có thể cung cấp thông tin gì để đối chiếu thời gian lưu trú và liên lạc?\nĐáp: Tôi có thể cung cấp thông tin đặt phòng/nhận phòng tại khách sạn và lịch sử cuộc gọi trên điện thoại để cơ quan điều tra đối chiếu.\n\nHỏi: Anh/Chị có áo khoác màu sáng không?\nĐáp: Tôi có áo khoác màu kem, nhưng nhiều người cũng có.\n\nHỏi: Anh/Chị cam đoan lời khai trên là đúng sự thật và sẵn sàng chịu trách nhiệm?\nĐáp: Tôi cam đoan đúng sự thật.\n\nIII. Xác nhận\n\nHỏi: Trong khoảng thời gian ở khách sạn, anh/chị có ai gặp hoặc liên hệ trực tiếp không?\nĐáp: Tôi không gặp ai tại khách sạn. Các liên hệ của tôi trong tối đó như tôi đã trình bày.\n\nHỏi: Anh/Chị có thể cho biết số phòng/khách sạn để đối chiếu không?\nĐáp: Tôi sẽ cung cấp thông tin lưu trú cho cơ quan điều tra để đối chiếu.\n\nHỏi: Anh/Chị có muốn bổ sung hay chỉnh sửa điểm nào trong lời khai này không?\nĐáp: Không. Tôi đã khai đầy đủ theo những gì tôi biết.\n\nBiên bản đã được đọc lại cho người khai nghe, cùng xác nhận và ký tên (hư cấu).",
        evidenceIds: ["e8"],
      },

      {
        id: "d6",
        code: "C02-TL06",
        title: "Hóa đơn khách sạn",
        type: "receipt",
        chapter: 2,
        description: "Hóa đơn và log thang máy.",
        content: `KHÁCH SẠN (hư cấu), QUẬN 1
Khách: Nguyễn Tố My    Phòng: 705
Nhận phòng: 02/03, 18:30

Phòng 1 đêm        1.250.000
Mì Ý (19:10)         165.000
Nước suối             30.000
Tổng cộng          1.445.000

LOG THẺ THANG MÁY, PHÒNG 705
18:34  lên tầng 7
21:40  xuống sảnh
03:10  lên tầng 7

Lễ tân ca đêm: "Tôi không thấy chị ấy quay lại sau tối."`,
        evidenceIds: ["e9"],
      },
      {
        id: "d7",
        code: "C02-TL07",
        title: "Mẩu tin địa phương",
        type: "newspaper",
        chapter: 1,
        description: "Mẩu tin ngắn trên chuyên mục công nghệ địa phương (hư cấu).",
        content:
          "NHỊP SỐNG CÔNG NGHỆ (HƯ CẤU)\nSố ra ngày 03/03/2026 | Chuyên mục: Cộng đồng công nghệ\n\nREVIEWER GIA BẢO HỦY LIVESTREAM ĐÊM KHUYA\nNhiều người theo dõi cho biết kênh của reviewer Phan Gia Bảo bất ngờ không lên sóng theo lịch dự kiến. Một số cộng sự xác nhận nhóm đang rà soát lại lịch làm việc trong ngày.\n\nNgười đại diện cộng đồng công nghệ tại TP.HCM cho biết Gia Bảo là gương mặt quen thuộc với các bài đánh giá thẳng thắn. Hiện chưa có thông tin chính thức nào khác được công bố.\n\nGhi chú: Mẩu tin chỉ phản ánh thông tin ban đầu do biên tập viên tổng hợp (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d8",
        code: "C02-TL08",
        title: "Nhật ký bảo vệ tòa nhà",
        type: "report",
        chapter: 1,
        description: "Trích nhật ký trực bảo vệ/chung cư The Vista (hư cấu).",
        content:
          "BAN QUẢN LÝ CHUNG CƯ THE VISTA (HƯ CẤU)\nTRÍCH NHẬT KÝ BẢO VỆ CA TRỰC\nKhu vực: Sảnh/thang máy khu B - Tầng 18\nNgày: 02-03/03/2026\n\nGhi nhận liên quan:\n- 19:12 02/03: Hệ thống ghi nhận mở cửa căn 1804 bằng thẻ chủ hộ (đối chiếu log khóa điện tử).\n- 02/03 tối: Ca trực sảnh ghi nhận lưu lượng ra vào bình thường, không có báo động từ căn 1804.\n- Sáng 03/03: Bảo vệ nhận đề nghị kiểm tra từ người quen của cư dân căn 1804 do liên hệ không được; báo quản lý tòa nhà.\n- 09:30 03/03: Quản lý tòa nhà phối hợp cơ quan chức năng tiếp cận căn 1804.\n\nGhi chú: Bản trích lập phục vụ điều tra, không thay cho dữ liệu camera/log hệ thống (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d9",
        code: "C02-TL09",
        title: "Biên bản niêm phong vật chứng",
        type: "report",
        chapter: 2,
        description: "Biên bản thu giữ/niêm phong vật chứng tại căn 1804 (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN NIÊM PHONG, THU GIỮ VẬT CHỨNG\nSố: 17/NP (hư cấu)\nThời gian lập: 10:20 ngày 03/03/2026\nĐịa điểm: Căn 1804, chung cư The Vista, TP.HCM\n\nI. Vật chứng thu giữ/niêm phong (tóm tắt)\n1. Điện thoại của nạn nhân (khóa màn hình) — thu giữ, niêm phong.\n2. Laptop tại bàn làm việc (đang mở trình soạn nội dung) — thu giữ, niêm phong.\n3. Dữ liệu trích xuất camera hành lang tầng 18 — sao lưu bản gốc.\n4. Mẫu vân tay/ dấu vết tại bàn làm việc và khu vực liên quan — thu theo quy trình.\n5. Bản sao dữ liệu tin nhắn (theo quy trình kỹ thuật) — lập hồ sơ kèm theo.\n\nII. Ghi nhận\n- Việc thu giữ được lập biên bản, chụp ảnh hiện trạng trước khi di chuyển vật chứng.\n- Không ghi nhận dấu đột nhập cửa chính tại thời điểm khám nghiệm.\n\nGhi chú: Biên bản phục vụ công tác điều tra (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d10",
        code: "C02-TL10",
        title: "Biên bản khám nghiệm tử thi chi tiết",
        type: "report",
        chapter: 2,
        description: "Khám nghiệm tử thi chi tiết, phù hợp báo cáo pháp y sơ bộ (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nTRUNG TÂM PHÁP Y\nBIÊN BẢN KHÁM NGHIỆM TỬ THI CHI TIẾT\nSố: 17/PKTT (hư cấu)\nThời gian lập: 04/03/2026\nNạn nhân: Phan Gia Bảo (nam, 27 tuổi)\n\nI. Căn cứ\n- Biên bản khám nghiệm hiện trường căn 1804, chung cư The Vista (03/03/2026).\n- Báo cáo pháp y sơ bộ số CASE-002-HS (hư cấu).\n\nII. Khám ngoài và ghi nhận tổn thương\n- Tổn thương vùng đầu phù hợp va đập mạnh với vật cứng (phù hợp mô tả cạnh bàn đá tại hiện trường).\n- Không đủ dấu hiệu cho thấy tự ngã đơn thuần (phù hợp nhận định sơ bộ).\n- Thu mẫu mô/vết bám để xét nghiệm bổ sung.\n\nIII. Kết luận bước đầu\n- Nguyên nhân sơ bộ: chấn thương đầu do va đập mạnh.\n- Thời điểm tử vong ước tính: 01:30 - 02:00 ngày 03/03/2026.\n- Ghi nhận kỹ thuật liên quan thiết bị: trên điện thoại nạn nhân có tác vụ hẹn giờ gửi tin nhắn lúc 02:17 (đã gửi) — dữ liệu này cần đối chiếu với mốc pháp y.\n\nIV. Ghi chú\n- Kết luận cuối cùng theo hồ sơ xét nghiệm chuyên môn đầy đủ (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d11",
        code: "C02-TL11",
        title: "Biên bản lời khai bổ sung / đối chất ngắn",
        type: "statement",
        chapter: 2,
        description: "Đối chiếu lời khai với dữ liệu liên lạc/khách sạn (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN LỜI KHAI BỔ SUNG / ĐỐI CHẤT NGẮN\nSố: 17/BS-DC (hư cấu)\nThời gian: 04/03/2026\nNgười tham gia: Nguyễn Tố My; Điều tra viên (hư cấu)\n\nHỏi: Chị xác nhận tối 02/03 chị ở khách sạn quận 1 và không rời phòng từ 1:00 đến sáng?\nĐáp: Đúng. Tôi ở khách sạn quận 1 từ tối 02/03 và không rời phòng từ 1:00 đến sáng.\n\nHỏi: Có cuộc gọi từ Bảo lúc 22:05, chị có phản hồi sau đó không?\nĐáp: Tôi có nhận cuộc gọi từ Bảo lúc 22:05 nhưng không nghe máy. Sau đó tôi không liên hệ thêm.\n\nHỏi: Cơ quan điều tra sẽ đối chiếu dữ liệu lưu trú và lịch sử liên lạc. Chị có đồng ý cung cấp không?\nĐáp: Có. Tôi sẽ cung cấp để đối chiếu.\n\nHỏi: Chị có muốn bổ sung hay chỉnh sửa điểm nào không?\nĐáp: Không. Tôi đã khai đúng sự thật.\n\nBiên bản được đọc lại cho người liên quan nghe, xác nhận và ký tên (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d12",
        code: "C02-TL12",
        title: "Biên nhận chuyến xe công nghệ",
        type: "receipt",
        chapter: 3,
        description: "Biên nhận chuyến xe từ cổng phụ khách sạn Hoàng Yến về gần The Vista (hư cấu).",
        content:
          "BIÊN NHẬN CHUYẾN XE (TRÍCH XUẤT ỨNG DỤNG - HƯ CẤU)\nMã chuyến: GX-203-2201\nTài xế: Đặng Văn Lộc\nThời gian đón: 21:50 02/03/2026\nĐiểm đón: Cổng phụ khách sạn Hoàng Yến, Quận 2\nĐiểm đến: Gần cổng B tòa The Vista An Phú\nThời gian đến: 22:06 02/03/2026\nHình thức thanh toán: Tiền mặt\nGhi chú: Khách nữ, áo khoác sáng, đội mũ.",
        evidenceIds: ["e10"],
      },
      {
        id: "d13",
        code: "C02-TL13",
        title: "Lời khai lễ tân khách sạn Hoàng Yến",
        type: "statement",
        chapter: 3,
        description: "Lễ tân ca đêm xác nhận khách phòng 705 rời quầy đêm khuya và quay lại gần sáng.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI\nSố: 02/LK-LT (hư cấu)\nThời gian: 03/03/2026 10:20\nNgười khai: Lưu Ngọc Hà, 27 tuổi, lễ tân khách sạn Hoàng Yến.\n\nHỏi: Tối 02/03 chị có thấy khách phòng 705 (Nguyễn Tố My) không?\nĐáp: Có. Khoảng 21:35-21:40 chị ấy xuống quầy hỏi đường ra cổng phụ rồi đi ra ngoài. Chị ấy mặc áo khoác sáng, đội mũ.\n\nHỏi: Sau đó chị có thấy khách quay lại không?\nĐáp: Tôi thấy lại khoảng gần 3 giờ sáng, chị ấy đi vào từ cổng phụ, vẻ vội.\n\nHỏi: Có camera quầy không?\nĐáp: Có, camera cổng phụ và sảnh. Tôi đã cung cấp cho cơ quan điều tra.",
        evidenceIds: ["e11"],
      },
      {
        id: "d14",
        code: "C02-TL14",
        title: "Trích chat My và nhãn hàng / Bảo",
        type: "chat",
        chapter: 4,
        description: "Đoạn chat cho thấy My bị dồn ép khi Bảo đe công khai vụ đối soát doanh thu.",
        content:
          "TRÍCH CHAT (HƯ CẤU)\nKênh: ứng dụng nhắn tin công việc\n\n02/03 18:05  Nhãn hàng: Chị gửi lại báo cáo doanh thu bản đầy đủ nhé, bên em đối soát thấy lệch số.\n02/03 18:12  My: Dạ để em kiểm tra lại với anh Bảo.\n02/03 18:20  My (nhắn riêng cho Bảo): Anh đừng gửi file đó cho hãng, em sửa lại được.\n02/03 18:22  Bảo: Tôi đã hẹn gặp luật sư sáng mai.\n02/03 18:23  My: Anh cho em một đêm thôi.",
        evidenceIds: ["e12"],
      },
      {
        id: "d15",
        code: "C02-TL15",
        title: "Mảnh ghi tay trong túi áo khoác",
        type: "handwriting",
        chapter: 4,
        description: "Mảnh giấy nhỏ thu trong túi áo khoác sáng của My (hư cấu).",
        content:
          "MẢNH GHI TAY (HƯ CẤU)\n(Chữ viết tay, mực xanh)\n\n- 21:40 xuống\n- 22:20 gặp\n- xóa lịch gửi\n- 03:10 về\n\nGhi chú: Mảnh giấy được thu khi kiểm tra áo khoác sáng của Nguyễn Tố My. Cần giám định chữ viết.",
        evidenceIds: ["e13"],
      },
      {
        id: "d16",
        image: "/img/tin-nhan-luc-02-17/doc-d16.png",
        code: "C02-TL16",
        title: "Camera cổng phụ khách sạn Hoàng Yến",
        type: "cctv",
        chapter: 4,
        description: "Trích xuất camera cổng phụ khách sạn cho thấy khách nữ áo sáng ra/vào (hư cấu).",
        content:
          "TRÍCH XUẤT CAMERA (HƯ CẤU)\nVị trí: Cổng phụ khách sạn Hoàng Yến\nNgày: 02-03/03/2026\n\n21:38:44 - Một phụ nữ mặc áo khoác sáng, đội mũ, đi ra cổng phụ và lên xe công nghệ.\n22:58:10 - Không ghi nhận người này quay lại.\n03:08:52 - Người phụ nữ mặc áo khoác sáng, đội mũ đi bộ vào cổng phụ, đi thẳng về khu thang máy.\n\nGhi chú: Góc camera không chụp rõ mặt khi đội mũ, nhưng đặc điểm áo khoác sáng phù hợp mô tả.",
        evidenceIds: ["e11", "e10"],
      }
    ],
    evidence: [
      {
        id: "e1",
        label: "Log khóa vân tay",
        description: "Khóa chỉ lưu lượt quét từ bên ngoài. Sau 21:05 không có lượt quét nào.",
        icon: "lock",
        sourceDocId: "d1",
        chapter: 1,
        pointValue: 35,
        critical: true,
        sourceExcerpt: "Lượt quét trong ngày 02/03: 20:12 (Bảo); 21:05 (Phúc). Sau 21:05 không có lượt quét nào.",
      },
      {
        id: "e2",
        label: "Phúc rời lúc 21:48",
        description: "Camera: Phúc rời tầng 18 lúc 21:48.",
        icon: "clock",
        sourceDocId: "d1",
        chapter: 1,
        pointValue: 15,
        sourceExcerpt: "Đối chiếu nhanh camera: Phúc rời tầng 18 lúc 21:48.",
      },
      {
        id: "e3",
        label: "Tin nhắn 02:17",
        description: "Tin nhắn được gửi lúc 02:17.",
        icon: "chat",
        sourceDocId: "d2",
        chapter: 1,
        pointValue: 35,
        critical: true,
        sourceExcerpt: "02:17 Bảo: Mai nói chuyện nha, đang mệt. Đừng qua đây.",
      },
      {
        id: "e4",
        label: "Tin nhắn gửi qua wifi nhà",
        description: "Tin nhắn được gửi qua wifi của căn hộ Bảo.",
        icon: "wifi",
        sourceDocId: "d2",
        chapter: 1,
        pointValue: 35,
        critical: true,
        sourceExcerpt: "Trạng thái: đã gửi qua wifi nhà",
      },
      {
        id: "e5",
        label: "Tử vong 22:00-23:00",
        description: "Khung thời gian pháp y ước tính: 22:00-23:00.",
        icon: "report",
        sourceDocId: "d3",
        chapter: 1,
        pointValue: 30,
        critical: true,
        sourceExcerpt: "1. Thời gian tử vong ước tính: 22:00-23:00 ngày 02/03.",
      },
      {
        id: "e6",
        label: "Người đội mũ lúc 22:20",
        description: "Một người che mặt đến hành lang lúc 22:20 và rời 22:52.",
        icon: "camera",
        sourceDocId: "d4",
        chapter: 2,
        pointValue: 25,
        sourceExcerpt:
          "22:20  Một người đội mũ, áo khoác sáng màu, che mặt, ra từ thang máy khách. Người này gõ cửa 1804. Cửa mở từ bên trong, người này bước vào.",
      },
      {
        id: "e7",
        label: "Rời đi lúc 22:52",
        description: "Người che mặt rời căn 1804 lúc 22:52.",
        icon: "exit",
        sourceDocId: "d4",
        chapter: 2,
        pointValue: 20,
        sourceExcerpt: "22:52  Người này ra khỏi căn 1804, mang theo một túi nhỏ, tự khép cửa.",
      },
      {
        id: "e8",
        label: "Áo khoác màu kem của Tố My",
        description: "Tố My khai có áo khoác màu kem.",
        icon: "coat",
        sourceDocId: "d5",
        chapter: 2,
        pointValue: 20,
        sourceExcerpt: "Đáp: Tôi có áo khoác màu kem, nhưng nhiều người cũng có.",
      },
      {
        id: "e9",
        label: "Log thang máy khách sạn",
        description: "Thẻ phòng Tố My xuống sảnh lúc 21:40, lượt lên tiếp theo lúc 03:10.",
        icon: "hotel",
        sourceDocId: "d6",
        chapter: 2,
        pointValue: 35,
        critical: true,
        sourceExcerpt: "21:40  xuống sảnh\n03:10  lên tầng 7",
      },
      { id: "e10", label: "Chuyến xe từ khách sạn về The Vista", description: "Biên nhận chuyến xe cho thấy một khách nữ áo khoác sáng đón tại cổng phụ khách sạn Hoàng Yến lúc 21:50 và đến gần The Vista lúc 22:06.", icon: "taxi", sourceDocId: "d12", chapter: 3, pointValue: 20, sourceExcerpt: "Điểm đón: Cổng phụ khách sạn Hoàng Yến, Quận 2" },
      { id: "e11", label: "Lễ tân thấy My rời khách sạn đêm khuya", description: "Lễ tân xác nhận My xuống quầy khoảng 21:35-21:40, mặc áo khoác sáng đội mũ, và chỉ quay lại gần 03:00 sáng.", icon: "person", sourceDocId: "d13", chapter: 3, pointValue: 20, critical: true, sourceExcerpt: "Khoảng 21:35-21:40 chị ấy xuống quầy hỏi đường ra cổng phụ rồi đi ra ngoài." },
      { id: "e12", label: "Chat đối soát doanh thu bị dồn ép", description: "Tin nhắn cho thấy Bảo đã chốt sẽ gặp luật sư sáng hôm sau, còn My xin 'một đêm thôi' — động cơ cấp bách.", icon: "chat", sourceDocId: "d14", chapter: 4, pointValue: 20, sourceExcerpt: "Bảo: Tôi đã hẹn gặp luật sư sáng mai." },
      { id: "e13", label: "Mảnh ghi tay lịch hành động", description: "Mảnh ghi tay trong túi áo khoác sáng của My có các mốc 21:40, 22:20, xóa lịch gửi, 03:10 — trùng khớp chuỗi hành vi.", icon: "note", sourceDocId: "d15", chapter: 4, pointValue: 25, critical: true, sourceExcerpt: "- 21:40 xuống" }
    ],
    dialogues: {
      s1: {
        suspectId: "s1",
        intro: "Khoa nói nhanh: 'Tôi bị vu. Tin nhắn đó chứng minh Bảo còn sống lúc 02:17.'",
        options: [
          {
            id: "s1q1",
            label: "Anh có biết mật khẩu wifi nhà Bảo không?",
            response: "Không. Tôi chỉ đến quay video thôi.",
          },
          {
            id: "s1q2",
            label: "Anh có mâu thuẫn gì với Bảo?",
            response: "Có tranh cãi tiền bạc, nhưng không đến mức giết người.",
          },
        ],
      },
      s2: {
        suspectId: "s2",
        intro: "Tố My bình tĩnh: 'Tôi đã ngủ ở khách sạn. Có hóa đơn.'",
        options: [
          {
            id: "s2q1",
            label: "Có ai thấy cô ở khách sạn lúc 22:30 không?",
            response: "Tôi ngủ mà, sao ai thấy. Nhưng tôi có check-in.",
          },
          {
            id: "s2q2",
            label: "Cô biết Bảo chuẩn bị đăng video gì không?",
            response: "Anh ấy định vu cáo sản phẩm của chúng tôi. Nó sẽ hủy sự nghiệp tôi.",
            revealEvidenceIds: ["e8"],
          },
          {
            id: "s2q3",
            label: "Sao log khách sạn không có cô suốt đêm?",
            response: "Tôi... tôi có xuống lấy đồ. Nhưng tôi không đến căn hộ Bảo!",
          },
        ],
      },
      s3: {
        suspectId: "s3",
        intro: "Phúc lo lắng: 'Tôi có vào nhà nhưng rời lúc 21:48. Camera thấy mà.'",
        options: [
          {
            id: "s3q1",
            label: "Anh còn giữ vân tay trên khóa không?",
            response: "Có, tôi chưa xóa. Nhưng tôi đã rời rồi.",
          },
        ],
      },
      s4: {
        suspectId: "s4",
        intro: "Lan Chi buồn bã: 'Tụi tôi chia tay nhưng vẫn tôn trọng nhau.'",
        options: [
          {
            id: "s4q1",
            label: "Chị còn biết wifi nhà Bảo không?",
            response: "Biết mật khẩu cũ, nhưng không chắc còn dùng không.",
          },
        ],
      },
      s5: {
        suspectId: "s5",
        intro: "Hà lễ tân trả lời gọn, bám theo sổ trực.",
        options: [
          { id: "s5q1", label: "Đêm đó chị có thấy Tố My rời khách sạn không?", response: "Có. Khoảng 21:35-21:40 chị ấy xuống quầy hỏi đường ra cổng phụ rồi đi ra ngoài, mặc áo khoác sáng đội mũ.", revealNote: "Xác nhận My rời khách sạn trước 22:00.", revealEvidenceIds:["e11"] },
          { id: "s5q2", label: "Khi nào chị thấy My quay lại?", response: "Gần 3 giờ sáng, chị ấy đi vào từ cổng phụ, khá vội.", revealNote: "Khớp mốc log thang máy 03:10.", revealEvidenceIds:["e11"] },
        ],
      },
      s6: {
        suspectId: "s6",
        intro: "Lộc tài xế nói theo trí nhớ chuyến xe.",
        options: [
          { id: "s6q1", label: "Chuyến tối 02/03 anh nhớ gì?", response: "Tôi đón một khách nữ áo khoác sáng ở cổng phụ khách sạn Hoàng Yến khoảng 21:50, chở đến gần cổng B The Vista.", revealNote: "Biên nhận chuyến xe khớp hướng di chuyển tới The Vista.", revealEvidenceIds:["e10"] },
          { id: "s6q2", label: "Anh có nhớ mặt khách không?", response: "Không rõ, khách đội mũ và khá im lặng.", revealNote: "Không đủ nhận dạng khuôn mặt." },
        ],
      },
    },
    board_rules: [
      {
        id: "b1",
        a: "e3",
        b: "e5",
        explanation: "Tin nhắn gửi 02:17; khung tử vong pháp y 22:00-23:00.",
        unlockNote: "Hai mốc thời gian này không trùng nhau.",
        points: 70,
      },
      {
        id: "b2",
        a: "e4",
        b: "e1",
        explanation: "Tin nhắn gửi qua wifi căn hộ; khóa không có lượt quét sau 21:05.",
        unlockNote: "Thiết bị gửi tin và cửa ra vào cho hai dữ kiện khác nhau.",
        points: 60,
      },
      {
        id: "b3",
        a: "e6",
        b: "e9",
        explanation: "Camera: người che mặt đến 22:20. Log khách sạn: Tố My rời phòng từ 21:40 đến 03:10.",
        unlockNote: "Khung giờ hai bên trùng nhau.",
        points: 70,
      },
    ],
    timeline: [
      { id: "t1", label: "Bảo về căn hộ", time: "20:12", order: 1 },
      { id: "t2", label: "Phúc đến mang đồ", time: "21:05", order: 2 },
      { id: "t3", label: "Phúc rời căn hộ", time: "21:48", order: 3 },
      { id: "t4", label: "Người đội mũ/áo khoác sáng vào tầng 18", time: "22:20", order: 4 },
      { id: "t5", label: "Bảo tử vong", time: "22:20-22:50", order: 5 },
      { id: "t6", label: "Người đội mũ rời tầng 18", time: "22:52", order: 6 },
      { id: "t7", label: "Tin nhắn được gửi từ điện thoại Bảo", time: "02:17", order: 7 },
    ],
    hints: [
      { id: "h1", level: 1, text: "Đặt mốc 02:17 cạnh mốc thời gian trong báo cáo pháp y.", cost: 20, chapter: 1 },
      { id: "h2", level: 2, text: "Xem tin nhắn 02:17 được tạo lúc nào và gửi qua mạng nào.", cost: 35, chapter: 2 },
      { id: "h3", level: 3, text: "Đối chiếu log thang máy khách sạn với khung giờ camera hành lang The Vista.", cost: 50, chapter: 2 },
      { id: "h4", level: 4, text: "Biên nhận chuyến xe và camera cổng phụ khách sạn cho thấy My rời khách sạn trước 22:00.", cost: 60, chapter: 3 },
      { id: "h5", level: 5, text: "Ghép chat bị dồn ép (d14) với mảnh ghi tay trong túi áo (d15): đó là động cơ + kế hoạch.", cost: 70, chapter: 4 },
    ],
    verdict_rules: {
      culpritId: "s2",
      motiveKeywords: ["video", "tố cáo", "sự nghiệp", "nhãn hàng", "bị lộ"],
      methodKeywords: ["đẩy", "ngã", "tin nhắn giả", "dựng alibi", "hẹn giờ", "ở lại trong nhà"],
      requiredEvidenceIds: ["e3", "e4", "e5", "e9"],
      minEvidenceToPass: 3,
      acceptedCulpritIds: ["s2"],
    },
    solution: {
      culpritId: "s2",
      culpritName: "Nguyễn Tố My",
      motive: "Bảo sắp công bố video tố cáo sản phẩm của nhãn hàng mà Tố My đại diện, đe dọa sự nghiệp của cô.",
      method:
        "Tố My đến căn 1804 lúc 22:20, được Bảo mở cửa. Xô xát khiến Bảo ngã đập đầu vào bàn đá. Lúc 22:41 cô dùng điện thoại của Bảo hẹn giờ tin nhắn gửi lúc 02:17, rồi rời đi lúc 22:52.",
      summary: "Tố My dựng alibi bằng khách sạn và tin nhắn giả, nhưng dữ liệu wifi và log khách sạn đã tố cáo cô.",
      keyContradictions: [
        "Tin nhắn 02:17 được gửi sau khi Bảo đã chết.",
        "Tin 02:17 là tin hẹn giờ, được tạo lúc 22:41.",
        "Tố My không có mặt ở khách sạn trong khung thời gian gây án.",
      ],
      evidenceExplanations: [
        { evidenceId: "e3", explanation: "Tin nhắn tạo alibi giả." },
        { evidenceId: "e4", explanation: "Chứng minh tin nhắn được gửi từ chính căn hộ." },
        { evidenceId: "e5", explanation: "Khung tử vong phá vỡ alibi tin nhắn." },
        { evidenceId: "e9", explanation: "Phá vỡ alibi khách sạn của Tố My." },
      ],
      timelineExplanation:
        "Tố My vào lúc 22:20, gây án trong khoảng 22:20-22:50, rời lúc 22:52 và để lại tin nhắn giả phát lúc 02:17.",
    },
  }),
  base({
    id: "case-003",
    slug: "bua-tiec-cuoi-cung",
    code: "CASE-003",
    cover_image: "/img/case3/thumbnail.png",
    thumb_image: "/img/case3/thumbnail.png",
    title: "Bữa tiệc cuối cùng",
    subtitle: "Ly rượu mừng sinh nhật đã bị tráo.",
    description:
      "Hoàng Nhật Nam, 45 tuổi, một doanh nhân, đột ngột gục xuống trong bữa tiệc sinh nhật riêng tư tại nhà hàng tư nhân ở TP.HCM. Buổi tiệc diễn ra trong không gian kín với số lượng khách mời hạn chế. Không khí ban đầu là tiếng nói chuyện, ly nước và những lời chúc mừng quen thuộc. Biến cố xảy ra nhanh đến mức nhiều người không kịp hiểu chuyện gì đang diễn ra. Vụ việc ngay lập tức biến một buổi gặp mặt thân mật thành hiện trường cần được điều tra. Những người có mặt quanh bàn tiệc có quan hệ rất khác nhau với Nam: vợ, đối tác kinh doanh, trợ lý và nhân viên phục vụ. Mỗi người chứng kiến một phần bữa tối, đứng ở một vị trí khác nhau và có lý do riêng để lo lắng. Bữa tiệc càng kín thì câu hỏi càng rõ: điều gì đã xảy ra trong một không gian tưởng như được kiểm soát. Hồ sơ vụ án tập trung vào hành vi, vị trí, thời điểm và những mâu thuẫn nhỏ trong lời kể. Đây là kiểu vụ việc mà cảm xúc dễ lấn át quan sát. Người điều tra cần giữ cái nhìn lạnh, đọc kỹ biên bản và không bỏ qua chi tiết tưởng như vô hại. Từ sơ đồ bàn tiệc đến lời khai, mọi thứ đều có thể quan trọng khi đặt đúng ngữ cảnh.",
    location: "Nhà hàng La Mer, Hà Nội",
    time_label: "20:45, 08/12/2025",
    difficulty: "medium",
    duration_minutes: 30,
    tags: ["đầu độc", "tiệc tối", "động cơ tài chính"],
    sort_order: 80,
    briefing: {
      summary:
        "Hoàng Nhật Nam (45 tuổi), doanh nhân, bị đột ngột gục xuống trong bữa tiệc sinh nhật riêng tư tại một nhà hàng tư nhân ở TP.HCM vào tối 18/01/2026. Buổi tiệc có quy mô nhỏ, chỉ gồm những người quen thuộc và nhân sự phục vụ trong không gian riêng. Sự việc xảy ra ngay trong lúc bữa tối đang diễn ra, khiến toàn bộ những người có mặt trở thành nhân chứng tiềm năng. Hồ sơ điều tra được lập để làm rõ nguyên nhân vụ việc và vai trò của từng người. Những nhân vật liên quan gồm Đặng Thuỳ Linh (vợ nạn nhân), Phan Quốc Bảo (đối tác kinh doanh), Nguyễn Hồng Tú (trợ lý) và Lưu Mỹ Duyên (nhân viên phục vụ). Mối quan hệ giữa họ với Nam trải dài từ gia đình, công việc đến trách nhiệm phục vụ tại bàn tiệc. Dù là buổi gặp mặt riêng tư, bối cảnh vẫn chứa nhiều lớp áp lực: chuyện làm ăn, cảm xúc cá nhân và những kỳ vọng xã hội. Hồ sơ ban đầu gồm sơ đồ bàn tiệc, biên bản, lời khai và các tài liệu liên quan. Điều tra viên cần đọc các tài liệu này như một bản đồ của buổi tối, không chỉ là danh sách sự kiện. Mỗi người có thể nhớ đúng một phần và quên một phần. Vì vậy, điều quan trọng là so sánh lời kể với vị trí, trình tự và các tài liệu khách quan. Vụ án yêu cầu sự kiên nhẫn và khả năng tách bạch cảm xúc khỏi dữ kiện.",
      mission: "Xác định ai đã tráo ly đồ uống, dùng cơ hội nào và vì sao.",
      location: "Nhà hàng La Mer, Hà Nội",
      timeLabel: "20:45, 08/12/2025",
      hook: "Kẻ sát nhân không cần rời khỏi bàn tiệc.",
    },
    victim: {
      name: "Hoàng Nhật Nam",
      age: 45,
      role: "Doanh nhân bất động sản",
      image: "/img/case3/Hoàng Nhật Nam.png",
      bio: "Sắp ký hợp đồng mua lại công ty đối tác. Có tiền sử tiểu đường.",
      cause: "Sốc hạ đường huyết do chất kích thích insulin",
    },
    chapters: [
      { id: "c1", order: 1, title: "Bàn tiệc", objective: "Đọc sơ đồ bàn ăn, kết quả xét nghiệm và camera để khoanh vùng nguồn nguy hiểm." },
      { id: "c2", order: 2, title: "Động cơ", objective: "Xác định ai có động cơ và cơ hội tiếp cận đồ uống của nạn nhân." },
      { id: "c3", order: 3, title: "Khoảnh khắc trà trộn", objective: "Khóa khoảnh khắc thao tác trên khay nước bằng lời khai và hóa đơn bàn VIP." },
      { id: "c4", order: 4, title: "Vật chứng và di chuyển", objective: "Đối chiếu camera bãi xe, túi xách và vật chứng thu giữ." },
      { id: "c5", order: 5, title: "Kết luận", objective: "Chốt thủ phạm, động cơ và chuỗi hành vi." },
    ],
    suspects: [
      {
        id: "s1",
        name: "Trịnh Quốc Vinh",
        avatar: "/img/case3/Trịnh Quốc Vinh.png",
        age: 46,
        role: "Đối tác kinh doanh",
        bio: "Công ty sắp bị Nam mua lại với giá thấp.",
        alibi: "Ngồi đối diện Nam, nói không rời bàn.",
        motive: "Tránh bị thâu tóm công ty.",
      },
      {
        id: "s2",
        name: "Lý Bích Ngọc",
        avatar: "/img/case3/Lý Bích Ngọc.png",
        age: 42,
        role: "Vợ nạn nhân",
        bio: "Biết rõ bệnh tiểu đường và thuốc của chồng.",
        alibi: "Ngồi bên phải Nam, đi vệ sinh lúc 20:20.",
        motive: "Tranh chấp tài sản hôn nhân.",
      },
      {
        id: "s3",
        name: "Đặng Minh Tú",
        avatar: "/img/case3/Đặng Minh Tú.png",
        age: 33,
        role: "Trợ lý cá nhân",
        bio: "Phụ trách thuốc và lịch uống của Nam.",
        alibi: "Ngồi xa Nam, đứng dậy nhận cuộc gọi lúc 20:30.",
        motive: "Bị Nam phát hiện làm giả chữ ký.",
      },
      {
        id: "s4",
        name: "Phùng Anh Dũng",
        avatar: "/img/case3/Phùng Anh Dũng.png",
        age: 24,
        role: "Phục vụ phòng riêng",
        bio: "Phục vụ duy nhất của phòng VIP tối đó.",
        alibi: "Ra vào bếp nhiều lần.",
        motive: "Không rõ động cơ cá nhân.",
      },
      {"id":"s5","name":"Võ Minh Khang","avatar":"/img/case3/Võ Minh Khang.png","age":36,"role":"Quản lý ca nhà hàng Sen Đêm","bio":"Quản lý ca tối, xác nhận sơ đồ bàn và việc nhân viên phục vụ mang khay nước vào phòng VIP.","alibi":"Làm việc tại quầy quản lý nhà hàng đến 23:30.","motive":"Không có mâu thuẫn với nạn nhân.","traits":["nguyên tắc","cẩn thận","áp lực công việc"]},
      {"id":"s6","name":"Lê Thanh Nga","avatar":"/img/case3/Lê Thanh Nga.png","age":24,"role":"Nhân viên thu ngân nhà hàng","bio":"Thu ngân ca tối, lưu hóa đơn đồ uống và thời điểm thanh toán bàn VIP.","alibi":"Ở quầy thu ngân từ 18:00 đến 23:00.","motive":"Không liên quan cá nhân với nạn nhân.","traits":["nhanh nhẹn","rụt rè","chính xác"]}
    ],
    documents: [
      {
        id: "d1",
        
        title: "Sơ đồ bàn tiệc",
        type: "map",
        chapter: 1,
        description: "Vị trí chỗ ngồi.",
        content:
          'SƠ ĐỒ BÀN TIỆC (PHỤ LỤC HỒ SƠ - HƯ CẤU)\nVụ: Bữa tiệc cuối cùng (CASE-003)\nĐịa điểm: Phòng VIP, Nhà hàng Sen Đêm\nThời gian sự kiện: 19:00 ngày 18/01/2026\nNgười lập sơ đồ: Tổ điều tra hiện trường (hư cấu)\n\nMÔ TẢ SƠ ĐỒ BÀN U (mở phía nam):\nBàn U, 6 chỗ.\nVị trí: Nam (đầu bàn, phía bắc), Linh (bên trái Nam), Bảo (bên phải Nam), Tú (đối diện Nam), Duyên phục vụ phía ngoài.\nLy nước cam của Nam đặt bên phải, có ký hiệu đáy chữ N.\n\nGHI CHÚ:\n- Sơ đồ thể hiện vị trí tương đối theo lời khai ban đầu và ảnh chụp hiện trường.\n- Ký hiệu "N" ở đáy ly do nhân viên phục vụ ghi nhận.',
        evidenceIds: ["e1"],
      },
            {
        id: "d1p1",
        title: "Ảnh hiện trường",
        type: "photo",
        chapter: 1,
        description: "",
        image: "/img/bua-tiec-cuoi-cung/doc-d1.png",
        content: "-",
      },
      {
        id: "d1p2",
        title: "Ảnh hiện trường",
        type: "photo",
        chapter: 1,
        description: "",
        image: "/img/bua-tiec-cuoi-cung/doc-d1b.png",
        content: "-",
      },
{
        id: "d2",
        image: "/img/bua-tiec-cuoi-cung/doc-d2.png",
        title: "Báo cáo y tế",
        type: "report",
        chapter: 1,
        description: "Kết quả xét nghiệm.",
        content:
          "TRUNG TÂM PHÁP Y (HƯ CẤU)\nPHIẾU KẾT QUẢ XÉT NGHIỆM BAN ĐẦU\nSố: 18/TY-PY (hư cấu)\nNgày lập: 19/01/2026\nNgười lập: Tổ giám định pháp y (hư cấu)\n\nI. Đối tượng xét nghiệm\nNạn nhân: Hoàng Nhật Nam (nam, 45 tuổi).\nMẫu: máu ngoại vi, dịch dạ dày, mẫu đồ uống thu tại hiện trường.\n\nII. Kết quả bước đầu\nNạn nhân có tiền sử tiểu đường type 2. Trong máu có dư lượng insulin tổng hợp cao bất thường.\nKhông phát hiện cồn độc. Nguồn nhiễm nhiều khả năng từ đồ uống.\n\nIII. Ghi chú\nKết quả nêu trên là bước đầu, cần đối chiếu với lời khai và vật chứng thu giữ.\nCác mẫu đã được niêm phong để phục vụ giám định bổ sung khi cần.\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Hồ sơ pháp y được lập sau khi thu thập mẫu máu, mẫu dịch và mẫu đồ uống tại phòng VIP.\n- Kết quả nêu “dư lượng insulin tổng hợp cao bất thường” được xem là dữ liệu cần đối chiếu với lời khai và sơ đồ bàn tiệc.\n- Ghi nhận “nguồn nhiễm nhiều khả năng từ đồ uống” chỉ là đánh giá bước đầu, cần đối chiếu với trình tự phục vụ và vị trí ly.\n- Tài liệu này dùng để hỗ trợ xác định hướng điều tra, không thay cho kết luận chuyên môn cuối cùng.",
        evidenceIds: ["e2", "e3"],
      },
      {
        id: "d3",
        title: "Camera phòng VIP",
        type: "report",
        chapter: 2,
        description: "Tóm tắt camera.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nCỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc\n\nTRÍCH XUẤT CAMERA PHÒNG VIP\nSố: CASE-003-HS (hư cấu)\nNguồn: Camera trong phòng VIP, Nhà hàng Sen Đêm\nThời gian: 18/01/2026\nĐơn vị trích xuất: Kỹ thuật hình sự (hư cấu)\n\nNỘI DUNG GHI NHẬN:\n19:42 - Bảo đứng lên bắt tay khách khác.\n19:43 - Tú đi vòng ra sau lưng Nam, tay chạm khu vực khay nước.\n19:44 - Duyên quay lại đặt ly, đặt nhầm vị trí rồi chỉnh lại theo lời Tú.\n\nGhi nhận: Góc quay không cận rõ thao tác tay trong từng giây; cần đối chiếu lời khai và sơ đồ bàn tiệc.\n\nGHI CHÚ:\n- Tài liệu được lập trong khuôn khổ hồ sơ vụ án, chỉ dùng cho mục đích điều tra/giảng dạy (hư cấu).\n- Các thông tin thời gian, địa điểm, nhân sự được ghi nhận theo nguồn tài liệu hiện có.\n\nBiên bản/tài liệu lập theo quy trình, phục vụ công tác điều tra (hư cấu).",
        evidenceIds: ["e4", "e5"],
      },
      {
        id: "d4",
        title: "Túi thuốc của trợ lý",
        type: "report",
        chapter: 2,
        description: "Vật chứng trong túi Tú.",
        content:
          "Biên bản thu giữ vật chứng (túi thuốc)\nSố: 18/BB-TG (hư cấu)\nThời gian thu giữ: 20:30 ngày 18/01/2026\nĐịa điểm: Túi xách của Nguyễn Hồng Tú\n\nTrong túi trợ lý Tú có hộp kim tiêm insulin bút, dán nhãn cá nhân.\nTình trạng niêm phong: đã thu giữ, dán nhãn, lập biên bản bàn giao (hư cấu).\nGhi nhận: vật chứng chuyển đơn vị giám định theo quy trình.\n\n(Phụ lục hồ sơ - hư cấu)\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Vật chứng được thu giữ tại hiện trường trong túi xách của Nguyễn Hồng Tú và lập biên bản ngay tại chỗ.\n- Việc thu giữ hộp kim tiêm insulin bút chỉ ghi nhận sự hiện diện của vật chứng; giá trị chứng cứ cần đối chiếu với lời khai và dữ liệu khác.\n- Nhãn dán cá nhân trên hộp được chụp ảnh hiện trạng trước khi niêm phong.\n- Vật chứng được bảo quản theo quy trình để phục vụ giám định bổ sung nếu cần.",
        evidenceIds: ["e6"],
      },
      {
        id: "d5",
        title: "Email hợp đồng",
        type: "email",
        chapter: 2,
        description: "Email từ Nam cho luật sư.",
        content:
          'Email hợp đồng (trích in)\nNguồn: Hộp thư công ty (trích phục vụ điều tra)\nThời gian in: 19/01/2026 (hư cấu)\n\nEmail từ Nam cho kế toán:\n"Nếu đối chiếu ra sai lệch, tôi sẽ báo công an sau sinh nhật. Không ký bổ sung cho Bảo."\n\nTệp đính kèm: bản đối chiếu hợp đồng (không in trong phụ lục này).\n\n(Phụ lục hồ sơ - hư cấu)',
        evidenceIds: ["e7"],
      },
      {
        id: "d6",
        title: "Lời khai phục vụ",
        type: "statement",
        chapter: 3,
        description: "Dũng khai.",
        content:
          'CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI NHÂN CHỨNG\nSố: 18/BB-LK (hư cấu)\nThời gian: 21:10 ngày 18/01/2026\nĐịa điểm: Phòng VIP, Nhà hàng Sen Đêm\nNgười khai: Lưu Mỹ Duyên (nhân viên phục vụ)\n\nHỏi: Chị mô tả lại lúc mang đồ uống ra bàn?\nĐáp: Lúc tôi đặt đồ uống, có hai ly nước cam giống nhau. Tôi hơi lúng túng. Trợ lý Tú nói "ly của anh Nam có chữ N" rồi tự tay xoay khay giúp tôi.\n\nHỏi: Sau đó chị có quan sát thêm gì không?\nĐáp: Tôi thấy mọi người tiếp tục nói chuyện bình thường. Tôi không nhớ rõ ai chạm thêm vào ly sau lúc đó.\n\n\nHỏi: Sau khi xoay khay, chị có quan sát ai chạm vào ly nước của anh Nam không?\nĐáp: Tôi không quan sát thấy thêm thao tác nào khác ngoài những gì tôi đã trình bày.\n\nHỏi: Chị có nhận được chỉ dẫn nào khác từ người trong bàn tiệc về việc đặt ly không?\nĐáp: Không, chỉ có lúc anh Tú nói về ly có chữ N.\n\nHỏi: Chị có muốn bổ sung hay chỉnh sửa điểm nào trong lời khai này không?\nĐáp: Không. Tôi đã khai đúng sự thật.\n\nLời khai đã được đọc lại cho người khai nghe, cùng xác nhận là đúng (hư cấu).\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Người khai là nhân viên phục vụ trực tiếp khu vực bàn tiệc trong phòng VIP.\n- Lời khai tập trung vào thời điểm đặt đồ uống và việc có hai ly nước cam giống nhau trên khay.\n- Chi tiết “ly của anh Nam có chữ N” và việc trợ lý Tú xoay khay được ghi nhận để đối chiếu với sơ đồ bàn tiệc và camera.\n- Cần đối chiếu lời khai này với trích xuất camera và các lời khai khác về cùng thời điểm.',
        evidenceIds: ["e8"],
      },
      {
        id: "d7",
        title: "Mảnh ghi chú viết tay",
        type: "handwriting",
        chapter: 2,
        description: "Mảnh giấy nhỏ thu trong khu vực chuẩn bị của phòng VIP (hư cấu).",
        content:
          "Ghi chú (chữ viết tay, hư cấu):\n- Kiểm tra lại bàn VIP trước 19:30\n- Hỏi bếp về ly nước cam dự phòng\n- Nhắc nhân sự giữ đúng sơ đồ chỗ ngồi\n\n(Chữ xiên nhanh, một phần bị nhòe mực, chưa xác định người viết.)",
        evidenceIds: [],
      },
      {
        id: "d8",
        title: "Đơn tiếp nhận tin báo/cấp cứu",
        type: "report",
        chapter: 1,
        description: "Ghi nhận tiếp nhận tin báo sự việc tại nhà hàng (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nPHIẾU TIẾP NHẬN TIN BÁO\nSố: 18/TN (hư cấu)\nThời gian tiếp nhận: 20:05 ngày 18/01/2026\nCán bộ tiếp nhận: Trực ban (hư cấu)\n\nI. Nguồn tin báo\n- Tin báo từ nhà hàng Sen Đêm (phòng VIP), qua tổng đài địa bàn.\n\nII. Nội dung tin báo\n- Trong bữa tiệc sinh nhật riêng tư tại phòng VIP, ông Hoàng Nhật Nam (45 tuổi) đột ngột gục xuống.\n- Nhân sự nhà hàng đã gọi cấp cứu và tạm giữ hiện trường bàn tiệc.\n\nIII. Xử lý ban đầu\n- Điều phối lực lượng đến hiện trường, phối hợp cấp cứu.\n- Yêu cầu giữ nguyên vị trí bàn tiệc, ly chén và sơ đồ chỗ ngồi cho đến khi tổ công tác làm việc.\n\nGhi chú: Phiếu lập theo thông tin ban đầu (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d9",
        title: "Biên bản niêm phong vật chứng",
        type: "report",
        chapter: 2,
        description: "Niêm phong ly nước và vật chứng liên quan tại phòng VIP (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN NIÊM PHONG, THU GIỮ VẬT CHỨNG\nSố: 18/NP (hư cấu)\nThời gian lập: 20:40 ngày 18/01/2026\nĐịa điểm: Phòng VIP, Nhà hàng Sen Đêm\n\nI. Vật chứng thu giữ/niêm phong (tóm tắt)\n1. Ly nước cam đặt tại vị trí của nạn nhân (có ký hiệu đáy chữ N) — niêm phong.\n2. Các ly nước liên quan trên bàn tiệc — thu mẫu/niêm phong để đối chiếu.\n3. Mẫu đồ uống thu tại hiện trường theo quy trình.\n4. Dữ liệu camera phòng VIP — sao lưu bản gốc.\n5. Vật chứng túi thuốc/kim tiêm insulin bút thu từ túi xách của Nguyễn Hồng Tú (theo biên bản thu giữ riêng).\n\nII. Ghi nhận\n- Ảnh chụp hiện trạng bàn tiệc và sơ đồ chỗ ngồi được lập trước khi di chuyển vật chứng.\n- Việc thu giữ có sự chứng kiến của đại diện nhà hàng (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d10",
        title: "Biên bản lời khai bổ sung / đối chất ngắn",
        type: "statement",
        chapter: 2,
        description: "Đối chiếu lời khai phục vụ với camera và sơ đồ bàn tiệc (hư cấu).",
        content:
          'CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN LỜI KHAI BỔ SUNG / ĐỐI CHẤT NGẮN\nSố: 18/BS-DC (hư cấu)\nThời gian: 19/01/2026\nNgười tham gia: Lưu Mỹ Duyên (phục vụ), Nguyễn Hồng Tú (trợ lý); Điều tra viên (hư cấu)\n\nHỏi (Duyên): Chị xác nhận lúc đặt đồ uống có hai ly nước cam giống nhau và anh Tú đã xoay khay?\nĐáp (Duyên): Đúng. Có hai ly nước cam giống nhau. Trợ lý Tú nói "ly của anh Nam có chữ N" rồi tự tay xoay khay giúp tôi.\n\nHỏi (Tú): Anh có chạm vào khay/ly trong thời điểm đó không?\nĐáp (Tú): Tôi chỉ chỉnh lại để tránh nhầm, vì thấy có ký hiệu chữ N dưới ly.\n\nHỏi: Dữ liệu camera phòng VIP ghi nhận 19:43 Tú đi vòng ra sau lưng Nam, tay chạm khu vực khay nước. Hai bên có ý kiến gì?\nĐáp (Duyên): Tôi thấy anh Tú chạm khu vực khay.\nĐáp (Tú): Tôi chỉ xoay khay như đã nói.\n\nHỏi: Các bên có muốn bổ sung hay chỉnh sửa không?\nĐáp: Không.\n\nBiên bản được đọc lại cho những người liên quan nghe, xác nhận và ký tên (hư cấu).',
        evidenceIds: [],
      },
      {"id":"d11","code":"C03-TL11","title":"Hóa đơn đồ uống bàn VIP","type":"receipt","chapter":3,"description":"Hóa đơn đồ uống bàn VIP có ghi 3 ly nước cam, trong đó có ly ghi chú \"N\".","content":"HÓA ĐƠN NHÀ HÀNG SEN ĐÊM (HƯ CẤU)\nBàn: VIP-02\nNgày: 18/01/2026 19:15\n1) Nước cam (ly) x3  150.000\n2) Bia lon x4  240.000\n3) Khai vị tổng hợp x1  220.000\nGhi chú phục vụ: 1 ly nước cam đánh dấu N.\nThu ngân: Lê Thanh Nga","evidenceIds":["e9"]},
      {"id":"d12","code":"C03-TL12","title":"Lời khai quản lý ca Võ Minh Khang","type":"statement","chapter":3,"description":"Quản lý ca xác nhận quy trình phục vụ và việc Tú hỏi về ly của anh Nam.","content":"CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI\nNgười khai: Võ Minh Khang, 36 tuổi, quản lý ca nhà hàng Sen Đêm.\n\nHỏi: Anh có biết ai chạm vào khay đồ uống không?\nĐáp: Tôi không đứng sát bàn. Nhưng nhân viên phục vụ báo lại có chị Tú hỏi ly nào của anh Nam rồi tự chỉnh khay.\nHỏi: Khay nước lúc đó ở đâu?\nĐáp: Trên bàn phục vụ cạnh phòng VIP, trước khi bưng vào.","evidenceIds":["e8","e9"]},
      {"id":"d13","image":"/img/bua-tiec-cuoi-cung/doc-d13.png","code":"C03-TL13","title":"Camera bãi xe nhà hàng","type":"cctv","chapter":4,"description":"Camera bãi xe ghi Tú đến sớm và cầm túi xách nhỏ khi vào nhà hàng.","content":"TRÍCH XUẤT CAMERA BÃI XE (HƯ CẤU)\n18:42:10 - Đặng Minh Tú xuống xe, mang túi xách nhỏ màu đen.\n18:43:05 - Tú đi vào cửa nhân viên/ngõ hông, không đi cùng nhóm khách.\n20:20:30 - Tú rời nhà hàng cùng nhóm, tay vẫn mang túi xách nhỏ.","evidenceIds":["e10"]},
      {"id":"d14","code":"C03-TL14","title":"Mảnh ghi tay trong sổ đặt bàn","type":"handwriting","chapter":4,"description":"Mảnh ghi tay nhắc nhở chuẩn bị đúng ly cho \"anh Nam\" (hư cấu).","content":"MẢNH GHI TAY (HƯ CẤU)\n(ghi trong sổ đặt bàn)\n- VIP 19:00\n- Ly N để gần anh Nam\n- hỏi bếp không để nhầm\nGhi chú: chữ viết chưa đối chiếu, cần giám định.","evidenceIds":["e9"]}
    ],
    evidence: [
      {
        id: "e1",
        label: "Ly có ký hiệu chữ N",
        description: "Ly của Nam được đánh dấu nhưng có thể bị tráo khi chỉnh lại.",
        icon: "cup",
        sourceDocId: "d1",
        chapter: 1,
        pointValue: 20,
      },
      {
        id: "e2",
        label: "Insulin tổng hợp bất thường",
        description: "Nguồn gây sốc hạ đường huyết không tự nhiên.",
        icon: "lab",
        sourceDocId: "d2",
        chapter: 1,
        pointValue: 40,
        critical: true,
      },
      {
        id: "e3",
        label: "Nạn nhân có tiểu đường",
        description: "Thủ phạm biết bệnh nền để chọn chất gây hại khó bị nghi ngay.",
        icon: "health",
        sourceDocId: "d2",
        chapter: 1,
        pointValue: 20,
      },
      {
        id: "e4",
        label: "Tú đi vòng sau lưng Nam",
        description: "Camera cho thấy Tú có cơ hội tiếp cận ly.",
        icon: "camera",
        sourceDocId: "d3",
        chapter: 2,
        pointValue: 35,
        critical: true,
      },
      {
        id: "e5",
        label: "Đồ uống bị chỉnh lại lúc 20:25",
        description: "Khoảnh khắc khay đồ uống bị xáo trộn.",
        icon: "tray",
        sourceDocId: "d3",
        chapter: 2,
        pointValue: 30,
        critical: true,
      },
      {
        id: "e6",
        label: "Bút insulin trong túi Tú",
        description: "Tú có phương tiện gây ra vụ việc.",
        icon: "needle",
        sourceDocId: "d4",
        chapter: 2,
        pointValue: 35,
        critical: true,
      },
      {
        id: "e7",
        label: "Email đe dọa tố giác Tú",
        description: "Động cơ rất mạnh trước thời điểm bữa tiệc.",
        icon: "mail",
        sourceDocId: "d5",
        chapter: 2,
        pointValue: 35,
        critical: true,
      },
      {
        id: "e8",
        label: "Tú tự tay xoay khay",
        description: "Tú tạo cơ hội tráo ly hợp pháp trước mặt mọi người.",
        icon: "hand",
        sourceDocId: "d6",
        chapter: 3,
        pointValue: 35,
        critical: true,
      },
      {"id":"e9","label":"Hóa đơn có ly nước cam đánh dấu N","description":"Hóa đơn bàn VIP xác nhận có ly nước cam đánh dấu N đúng theo sơ đồ bàn.","icon":"receipt","sourceDocId":"d11","chapter":3,"pointValue":10,"sourceExcerpt":"Ghi chú phục vụ: 1 ly nước cam đánh dấu N."},
      {"id":"e10","label":"Tú mang túi xách nhỏ từ bãi xe","description":"Camera bãi xe ghi Tú đến sớm và mang túi xách nhỏ, phù hợp với vật chứng thu giữ sau đó.","icon":"camera","sourceDocId":"d13","chapter":4,"pointValue":15,"sourceExcerpt":"Đặng Minh Tú xuống xe, mang túi xách nhỏ màu đen."}
    ],
    dialogues: {
      s1: {
        suspectId: "s1",
        intro: "Vinh cau mày: 'Tôi có lý do giận Nam, nhưng tôi không ngu đến mức hạ độc ngay trước mặt mình.'",
        options: [
          {
            id: "s1q1",
            label: "Anh có rời bàn không?",
            response: "Không. Tôi ngồi đối diện anh ấy suốt buổi.",
            revealNote: "Alibi vị trí khá vững.",
          },
        ],
      },
      s2: {
        suspectId: "s2",
        intro: "Ngọc khóc: 'Tôi biết thuốc của chồng tôi, tôi sẽ không làm vậy.'",
        options: [
          {
            id: "s2q1",
            label: "Chị đi vệ sinh lúc mấy giờ?",
            response: "Khoảng 20:20. Khi tôi về thì đồ uống đã được bưng ra.",
            revealNote: "Ngọc không ở bàn lúc khay đồ uống bị chỉnh.",
          },
        ],
      },
      s3: {
        suspectId: "s3",
        intro: "Tú nói nhỏ: 'Tôi chỉ lo cho anh Nam thôi.'",
        options: [
          {
            id: "s3q1",
            label: "Vì sao cô mang bút insulin?",
            response: "Vì anh Nam hay quên. Tôi luôn mang để hỗ trợ.",
            revealNote: "Có phương tiện.",
          },
          {
            id: "s3q2",
            label: "Cô có chạm vào khay đồ uống không?",
            response: "Tôi chỉ giúp phục vụ quay đúng ly. Không có gì lạ.",
            revealEvidenceIds: ["e8"],
            revealNote: "Khôi có phương tiện tiếp cận phòng khóa trái.",
          },
          {
            id: "s3q3",
            label: "Nam có nói sẽ tố cáo cô không?",
            response: "Anh ấy hiểu lầm! Tôi định giải thích sau bữa tiệc.",
            revealNote: "Khôi khai M.H là Mai Anh và thừa nhận bàn về két sắt.",
          },
        ],
      },
      s4: {
        suspectId: "s4",
        intro: "Dũng run: 'Tôi chỉ phục vụ thôi. Tôi không biết thuốc gì hết.'",
        options: [
          {
            id: "s4q1",
            label: "Ai giúp anh chỉnh ly?",
            response: "Chị trợ lý Tú. Chị ấy chỉ vào ly có chữ N.",
            revealNote: "Nhân chứng quan trọng.",
          },
        ],
      },
      s5: {"suspectId":"s5","intro":"Quản lý ca Khang trả lời theo quy trình.","options":[{"id":"s5q1","label":"Anh có thấy ai chạm vào khay nước không?","response":"Tôi không đứng sát bàn, nhưng nhân viên phục vụ có báo chị Tú hỏi ly của anh Nam rồi tự chỉnh khay.","revealNote":"Củng cố lời khai phục vụ về việc Tú chạm khay.","revealEvidenceIds":["e8"]},{"id":"s5q2","label":"Ly của anh Nam được đánh dấu thế nào?","response":"Trên hóa đơn có ghi chú ly nước cam đánh dấu N theo yêu cầu phục vụ.","revealNote":"Khớp với sơ đồ bàn và hóa đơn.","revealEvidenceIds":["e9"]}]},
      s6: {"suspectId":"s6","intro":"Thu ngân Nga hơi lo nhưng nhớ hóa đơn rõ.","options":[{"id":"s6q1","label":"Hóa đơn bàn VIP có gì đặc biệt?","response":"Có 3 ly nước cam, trong đó một ly được ghi chú chữ N.","revealNote":"Xác nhận hóa đơn đồ uống.","revealEvidenceIds":["e9"]},{"id":"s6q2","label":"Ai yêu cầu ghi chú đó?","response":"Bên phục vụ báo lại lúc lên món, tôi chỉ ghi theo.","revealNote":"Nga không phải người chạm khay."}]}
    },
    board_rules: [
      {
        id: "b1",
        a: "e2",
        b: "e6",
        explanation: "Insulin tổng hợp gây sốc trùng với bút insulin Tú mang theo.",
        unlockNote: "Phương tiện đã được xác định.",
        points: 60,
      },
      {
        id: "b2",
        a: "e5",
        b: "e8",
        explanation: "Khay đồ uống bị chỉnh lúc 20:25 và Tú chính là người xoay khay.",
        unlockNote: "Tú có cơ hội tráo ly.",
        points: 70,
      },
      {
        id: "b3",
        a: "e7",
        b: "e4",
        explanation: "Tú có động cơ bị tố giác và có khoảnh khắc đi vòng sau lưng Nam.",
        unlockNote: "Động cơ + cơ hội hội tụ ở Tú.",
        points: 70,
      },
    ],
    timeline: [
      { id: "t1", label: "Nam gửi email đe dọa tố giác Tú", time: "18:02", order: 1 },
      { id: "t2", label: "Bữa tiệc bắt đầu", time: "19:30", order: 2 },
      { id: "t3", label: "Ngọc rời bàn đi vệ sinh", time: "20:18", order: 3 },
      { id: "t4", label: "Dũng bưng khay, Tú xoay khay đồ uống", time: "20:25", order: 4 },
      { id: "t5", label: "Tú đi vòng sau lưng Nam khi nhận cuộc gọi", time: "20:30", order: 5 },
      { id: "t6", label: "Nam uống nước cam và ngã gục", time: "20:40", order: 6 },
    ],
    hints: [
      {
        id: "h1",
        level: 1,
        text: "Không phải ai cũng hiểu bệnh của nạn nhân và mang theo loại thuốc đó.",
        cost: 25,
        chapter: 1,
      },
      { id: "h2", level: 2, text: "Khoảnh khắc khay đồ uống bị 'chỉnh lại' là then chốt.", cost: 50, chapter: 2 },
      {
        id: "h3",
        level: 3,
        text: "Tú có cả động cơ (email tố giác), phương tiện (bút insulin) và cơ hội (xoay khay, đi vòng sau lưng Nam).",
        cost: 80,
        chapter: 3,
      },
      {"id":"h4","level":4,"text":"Hóa đơn d11 và lời khai quản lý ca xác nhận có ly nước cam đánh dấu N đúng với sơ đồ bàn.","cost":80,"chapter":3},
      {"id":"h5","level":5,"text":"Camera bãi xe (d13) cho thấy Tú mang túi xách nhỏ từ lúc đến; đối chiếu với biên bản thu giữ hộp insulin bút.","cost":100,"chapter":4}    ],
    verdict_rules: {
      culpritId: "s3",
      motiveKeywords: ["giả chữ ký", "tố giác", "công an", "biển thủ", "bị lộ"],
      methodKeywords: ["insulin", "tráo ly", "nước cam", "tiêm", "hạ đường huyết"],
      requiredEvidenceIds: ["e2", "e6", "e7", "e8"],
      minEvidenceToPass: 3,
      acceptedCulpritIds: ["s3"],
    },
    solution: {
      culpritId: "s3",
      culpritName: "Đặng Minh Tú",
      motive: "Tú bị Nam phát hiện giả chữ ký và sẽ bị tố giác sau bữa tiệc.",
      method:
        "Tú lợi dụng lúc chỉnh khay đồ uống để tráo ly nước cam có ký hiệu và dùng bút insulin đã mang sẵn để pha vào đồ uống của Nam.",
      summary: "Một vụ đầu độc được ngụy trang thành tai biến sức khỏe ngay tại bàn tiệc.",
      keyContradictions: [
        "Tú nói chỉ giúp chỉnh ly nhưng lại là người duy nhất có insulin và động cơ cấp bách.",
        "Thời điểm xoay khay trùng với cơ hội tiếp cận đồ uống.",
      ],
      evidenceExplanations: [
        { evidenceId: "e2", explanation: "Xác nhận chất gây hại." },
        { evidenceId: "e6", explanation: "Phương tiện gây án." },
        { evidenceId: "e7", explanation: "Động cơ." },
        { evidenceId: "e8", explanation: "Cơ hội tráo ly." },
      ],
      timelineExplanation:
        "Sau email tố giác lúc 18:02, Tú chuẩn bị bút insulin và lợi dụng lúc phục vụ đặt đồ uống để tráo ly.",
    },
  }),
  base({
    id: "case-004",
    slug: "khach-phong-307",
    code: "CASE-004",
    cover_image: "/img/case4/thumbnail.png",
    thumb_image: "/img/case4/thumbnail.png",
    title: "Khách phòng 307",
    subtitle: "Khách sạn ghi nhận một người, nhưng camera thấy hai.",
    description:
      "Trần Duy Khánh, một nhà báo, được tìm thấy bất tỉnh trong phòng 307 của khách sạn Minh Hà vào khuya. Phòng được quản lý bằng thẻ từ, hành lang có camera và lễ tân có sổ ghi nhận ra vào. Từ bên ngoài, đây tưởng như một không gian dễ kiểm soát. Nhưng vụ việc tại phòng 307 cho thấy một nơi tưởng chừng kín kẽ vẫn có thể chứa nhiều câu hỏi. Những dấu vết trong phòng, dữ liệu thẻ từ và lời kể của các bên không tạo thành một bức tranh đơn giản. Những người liên quan gồm quản lý khách sạn, người môi giới, một nhân vật có lý do theo dõi nạn nhân và một người làm việc tại lễ tân. Mỗi người đều ở gần hệ thống vận hành của khách sạn theo một cách khác nhau. Hồ sơ vụ án không chỉ hỏi ai đã có mặt, mà còn hỏi ai có quyền tiếp cận, ai có cơ hội và ai hiểu quy trình của khách sạn. Đây là vụ án của những hành lang yên tĩnh, những lần quẹt thẻ tưởng như bình thường và những khoảng trống giữa dữ liệu máy móc với lời khai con người. Điều tra viên cần theo dấu từng bước nhỏ, từ cửa phòng đến lễ tân, từ camera đến lời kể. Khi mọi thứ đều có thể được ghi lại, điều đáng sợ nhất là thứ không khớp với ghi nhận.",
    location: "Khách sạn Hoàng Sa, Huế",
    time_label: "01:05, 19/01/2026",
    difficulty: "hard",
    duration_minutes: 35,
    tags: ["khách sạn", "danh tính", "camera"],
    sort_order: 70,
    briefing: {
      summary:
        "Nhà báo Trần Duy Khánh bị tấn công và được tìm thấy bất tỉnh trong phòng 307 khách sạn Minh Hà vào tối 21/02/2026. Vụ việc diễn ra tại một khách sạn có hệ thống thẻ từ, camera hành lang và quy trình lễ tân tương đối rõ ràng. Bối cảnh ban đầu khiến cơ quan điều tra phải đặt câu hỏi về quyền tiếp cận phòng và tính chính xác của các ghi nhận. Hồ sơ có bốn nhân vật liên quan: Lý Bảo Minh (quản lý khách sạn), Đinh Thế Tài (tài xế/đầu mối), Nguyễn Lan Nhung (nhà môi giới bất động sản) và Vũ Mỹ Hạnh (lễ tân). Mỗi người có mối liên hệ khác nhau với khách sạn, với nạn nhân hoặc với khoảng thời gian xảy ra vụ việc. Các tài liệu ban đầu gồm biên bản hiện trường, trích xuất thẻ từ, camera hành lang, camera bãi xe, lời khai và tin nhắn phục hồi. Đây là loại hồ sơ đòi hỏi đọc đồng thời cả con người và hệ thống. Một quy trình tưởng như chặt chẽ vẫn có thể có điểm mù. Một lời khai có thể đúng về cảm nhận nhưng chưa đủ về chi tiết. Điều tra viên cần đi từng bước, không bỏ qua sự khác nhau giữa “ai có mặt” và “ai có quyền vào phòng”. Mục tiêu giai đoạn đầu là dựng lại bức tranh tiếp cận phòng 307 và xác định những điểm chưa ăn khớp.",
      mission: "Xác định 'người thứ hai' đã vào phòng 307 bằng cách nào.",
      location: "Khách sạn Hoàng Sa, Huế",
      timeLabel: "01:05, 19/01/2026",
      hook: "Một phòng khách sạn có thể giấu một người — nhưng không giấu được dữ liệu.",
    },
    victim: {
      name: "Trần Duy Khánh",
      age: 39,
      role: "Nhà báo điều tra",
      image: "/img/case4/Trần Duy Khánh.png",
      bio: "Đang theo dõi một vụ đấu thầu đất.",
      cause: "Bị đánh gây chấn thương, sống sót nhưng hôn mê",
    },
    chapters: [
      { id: "c1", order: 1, title: "Phòng 307", objective: "Kiểm tra hiện trường, dấu vết vào phòng và chiếc điện thoại của nạn nhân." },
      { id: "c2", order: 2, title: "Danh tính", objective: "Tìm ra ai có thể vào phòng mà không bị lễ tân ghi nhận." },
      { id: "c3", order: 3, title: "Dấu vết số", objective: "Ghép tin nhắn, cuộc gọi và chuyển khoản để xác định ai tiếp cận Khánh." },
      { id: "c4", order: 4, title: "Vật chứng bỏ lại", objective: "Rà vật chứng áo hoodie, camera bãi xe và biên bản thu giữ." },
      { id: "c5", order: 5, title: "Kết luận", objective: "Chốt thủ phạm, động cơ và chuỗi hành vi." },
    ],
    suspects: [
      {
        id: "s1",
        name: "Nguyễn Thế Sơn",
        avatar: "/img/case4/Nguyễn Thế Sơn.png",
        age: 44,
        role: "Giám đốc công ty xây dựng",
        bio: "Bị Khánh điều tra về đấu thầu.",
        alibi: "Nói ở phòng 502 từ 22:00.",
        motive: "Bị phanh phui.",
      },
      {
        id: "s2",
        name: "Hà Mỹ Linh",
        avatar: "/img/case4/Hà Mỹ Linh.png",
        age: 31,
        role: "Lễ tân ca tối",
        bio: "Có quyền làm thẻ từ và xem camera.",
        alibi: "Nói ở quầy lễ tân cả ca.",
        motive: "Nhận tiền từ Sơn (lời đồn).",
      },
      {
        id: "s3",
        name: "Phạm Đức Tài",
        avatar: "/img/case4/Phạm Đức Tài.png",
        age: 36,
        role: "Tài xế của Sơn",
        bio: "Đưa Sơn đến khách sạn, biết mặt Khánh.",
        alibi: "Nói ngủ trong xe ở bãi đỗ.",
        motive: "Làm theo lệnh Sơn.",
      },
      {
        id: "s4",
        name: "Lê Hồng Nhung",
        avatar: "/img/case4/Lê Hồng Nhung.png",
        age: 29,
        role: "PR đối ngoại",
        bio: "Hẹn gặp Khánh để 'trao tài liệu'.",
        alibi: "Nói chỉ gặp ở sảnh 10 phút rồi về.",
        motive: "Bảo vệ công ty.",
      },
      {"id":"s5","name":"Trần Quốc Bình","avatar":"/img/case4/Trần Quốc Bình.png","age":33,"role":"Bảo vệ bãi xe khách sạn","bio":"Bảo vệ ca đêm bãi xe, thấy xe của Sơn ra vào và người mặc hoodie di chuyển.","alibi":"Trực bãi xe khách sạn từ 22:00 đến 06:00.","motive":"Không có mâu thuẫn với nạn nhân.","traits":["thẳng","cẩn thận","quan sát"]},
      {"id":"s6","name":"Nguyễn Mai Phương","avatar":"/img/case4/Nguyễn Mai Phương.png","age":29,"role":"Nhân viên buồng phòng","bio":"Nhân viên buồng phòng phụ trách tầng 3, có thấy hành lang tối hôm đó.","alibi":"Làm việc ở khu buồng phòng đến 22:30 rồi về khu nhân viên.","motive":"Không liên quan cá nhân với nạn nhân.","traits":["tỉ mỉ","hay sợ","ngắn gọn"]}
    ],
    documents: [
      {
        id: "d1",
        
        title: "Báo cáo hiện trường",
        type: "report",
        chapter: 1,
        description: "Phòng 307.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐỘI ĐIỀU TRA HIỆN TRƯỜNG\nBIÊN BẢN KHÁM NGHIỆM HIỆN TRƯỜNG\nSố: 307/BB-KNHT (hư cấu)\nThời gian lập: 23:40 ngày 21/02/2026\nĐịa điểm: Phòng 307, Khách sạn Minh Hà\n\nI. Tiếp nhận và phong tỏa\nTổ công tác tiếp nhận tin báo từ lễ tân khách sạn. Hiện trường được phong tỏa ngay khi đến nơi.\n\nII. Mô tả hiện trường\nKhánh bất tỉnh cạnh bàn. Hai ly nước trên bàn, một ly có vết son. Thẻ từ phòng nằm trong phòng.\nKhông có dấu đột nhập cửa chính. Cửa sổ khóa.\n\nIII. Thu giữ và ghi nhận\nThu giữ ly nước, thẻ từ, dữ liệu camera hành lang/bãi xe và log thẻ từ theo quy trình.\nBiên bản lập xong lúc 00:20 ngày 22/02/2026 (hư cấu).\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Hiện trường được phong tỏa ngay sau khi tổ công tác tiếp nhận tin báo từ lễ tân.\n- Biên bản ghi nhận các dấu hiệu ban đầu: hai ly nước trên bàn, một ly có vết son, thẻ từ phòng nằm trong phòng.\n- Ghi nhận “không có dấu đột nhập cửa chính, cửa sổ khóa” được dùng để đối chiếu với log thẻ từ và camera hành lang.\n- Danh mục vật chứng thu giữ được lập riêng và chuyển theo quy trình bảo quản.",
        evidenceIds: ["e1", "e2"],
      },
            {
        id: "d1p1",
        title: "Ảnh hiện trường",
        type: "photo",
        chapter: 1,
        description: "",
        image: "/img/khach-phong-307/doc-d1.png",
        content: "-",
      },
      {
        id: "d1p2",
        title: "Ảnh hiện trường",
        type: "photo",
        chapter: 1,
        description: "",
        image: "/img/khach-phong-307/doc-d1b.png",
        content: "-",
      },
{
        id: "d2",
        title: "Log thẻ từ",
        type: "report",
        chapter: 1,
        description: "Lịch sử mở cửa phòng 307.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nCỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc\n\nLOG THẺ TỪ PHÒNG 307\nSố: CASE-004-HS (hư cấu)\nNguồn: Hệ thống khóa thẻ từ Khách sạn Minh Hà\nThời gian trích xuất: 21/02/2026\nĐơn vị trích xuất: Bộ phận kỹ thuật khách sạn (hư cấu)\n\nNỘI DUNG GHI NHẬN:\n19:05 - Khánh mở cửa bằng thẻ phòng 307.\n19:55 - Mở cửa bằng thẻ master (lễ tân).\n23:10 - Mở cửa bằng thẻ phòng 307.\n23:18 - Cửa mở từ trong (tay nắm).\n\nGhi chú: Dữ liệu thời gian theo đồng hồ hệ thống; đã sao lưu bản gốc.\n\nGHI CHÚ:\n- Tài liệu được lập trong khuôn khổ hồ sơ vụ án, chỉ dùng cho mục đích điều tra/giảng dạy (hư cấu).\n- Các thông tin thời gian, địa điểm, nhân sự được ghi nhận theo nguồn tài liệu hiện có.\n\nBiên bản/tài liệu lập theo quy trình, phục vụ công tác điều tra (hư cấu).",
        evidenceIds: ["e3", "e4"],
      },
      {
        id: "d3",
        image: "/img/khach-phong-307/doc-d3.png",
        title: "Camera hành lang",
        type: "report",
        chapter: 2,
        description: "Hành lang tầng 3.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nCỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc\n\nCAMERA HÀNH LANG TẦNG 3\nSố: CASE-004-HS (hư cấu)\nNguồn: Camera hành lang tầng 3, Khách sạn Minh Hà\nThời gian: 21/02/2026\nĐơn vị trích xuất: Kỹ thuật hình sự (hư cấu)\n\nNỘI DUNG GHI NHẬN:\n19:50 - Nhung rời phòng 307.\n20:15 - Nhung rời phòng, đi thang bộ xuống.\n23:08 - Một người mặc áo hoodie đen đội mũ đi vào 307.\n23:17 - Người này rời đi, cúi mặt.\n\nGhi nhận: Chất lượng hình ảnh hạn chế do ánh sáng và góc quay.\n\nGHI CHÚ:\n- Tài liệu được lập trong khuôn khổ hồ sơ vụ án, chỉ dùng cho mục đích điều tra/giảng dạy (hư cấu).\n- Các thông tin thời gian, địa điểm, nhân sự được ghi nhận theo nguồn tài liệu hiện có.\n\nBiên bản/tài liệu lập theo quy trình, phục vụ công tác điều tra (hư cấu).",
        evidenceIds: ["e5", "e6"],
      },
      {
        id: "d4",
        title: "Camera bãi xe",
        type: "report",
        chapter: 2,
        description: "Bãi xe khách sạn.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nCỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc\n\nCAMERA BÃI XE KHÁCH SẠN\nSố: CASE-004-HS (hư cấu)\nNguồn: Camera bãi xe Khách sạn Minh Hà\nThời gian: 21/02/2026\nĐơn vị trích xuất: Kỹ thuật hình sự (hư cấu)\n\nNỘI DUNG GHI NHẬN:\n23:02 - Tài bước khỏi xe, mang áo hoodie đen.\n23:25 - Tài quay lại xe, không còn áo hoodie.\n\nGhi nhận: Cần đối chiếu với camera hành lang và lời khai liên quan.\n\nGHI CHÚ:\n- Tài liệu được lập trong khuôn khổ hồ sơ vụ án, chỉ dùng cho mục đích điều tra/giảng dạy (hư cấu).\n- Các thông tin thời gian, địa điểm, nhân sự được ghi nhận theo nguồn tài liệu hiện có.\n\nBiên bản/tài liệu lập theo quy trình, phục vụ công tác điều tra (hư cấu).",
        evidenceIds: ["e7"],
      },
      {
        id: "d5",
        title: "Lời khai lễ tân",
        type: "statement",
        chapter: 2,
        description: "Mỹ Linh khai.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI NHÂN CHỨNG\nSố: 307/BB-LK (hư cấu)\nThời gian: 00:35 ngày 22/02/2026\nĐịa điểm: Khách sạn Minh Hà (hư cấu)\nNgười khai: Vũ Mỹ Hạnh (lễ tân)\nCán bộ ghi lời khai: Điều tra viên (hư cấu)\n\nI. Thông tin người khai\n- Họ tên: Vũ Mỹ Hạnh.\n- Vai trò: lễ tân khách sạn Minh Hà, trực ca trong thời điểm liên quan.\n\nII. Nội dung hỏi - đáp\nHỏi: Khoảng 19:55 chị có lên phòng 307 không?\nĐáp: Lúc 19:55 tôi dùng thẻ master lên kiểm tra minibar theo quy trình. Tôi không thấy ai khác. Tôi không làm thẻ phụ cho phòng 307.\n\nHỏi: Chị có trao thẻ hoặc thông tin phòng cho ai không?\nĐáp: Không. Sau khi kiểm tra tôi xuống quầy lễ tân và tiếp tục ca làm việc.\n\nHỏi: Việc dùng thẻ master lúc 19:55 có được ghi nhận theo quy trình không?\nĐáp: Có. Đó là thao tác kiểm tra minibar theo quy trình ca làm việc.\n\nIII. Xác nhận\n\nHỏi: Khi kiểm tra minibar ở phòng 307, chị có để ý tình trạng cửa phòng hoặc vật dụng bất thường không?\nĐáp: Tôi không thấy dấu hiệu bất thường rõ rệt; tôi chỉ làm việc theo quy trình kiểm tra minibar.\n\nHỏi: Sau 19:55, chị có dùng thẻ master lên phòng 307 lần nào nữa không?\nĐáp: Không, tôi không lên lại phòng 307.\n\nHỏi: Chị có muốn bổ sung hay chỉnh sửa điểm nào trong lời khai này không?\nĐáp: Không. Tôi đã trình bày đầy đủ.\n\nLời khai đã được đọc lại cho người khai nghe, cùng xác nhận là đúng (hư cấu).",
        evidenceIds: ["e8"],
      },
      {
        id: "d6",
        title: "Tin nhắn Khánh",
        type: "message",
        chapter: 3,
        description: "Tin nhắn Khánh gửi biên tập viên.",
        content:
          'Tin nhắn Khánh (trích)\nNguồn: Điện thoại nạn nhân (trích phục vụ điều tra)\nThời gian trích: 22/02/2026 (hư cấu)\n\nTin từ số lạ:\n"Anh Khánh, tôi là tài xế của Nhung. Em gái tôi để quên tài liệu, anh mở cửa giúp 5 phút."\n\nGhi chú: Số gửi đã được ghi nhận để xác minh thuê bao.\n\n(Phụ lục hồ sơ - hư cấu)',
        evidenceIds: ["e9"],
      },
      {
        id: "d7",
        title: "Nhật ký lễ tân ca trực",
        type: "report",
        chapter: 1,
        description: "Trích nhật ký ca trực lễ tân khách sạn Minh Hà (hư cấu).",
        content:
          "KHÁCH SẠN MINH HÀ (HƯ CẤU)\nTRÍCH NHẬT KÝ CA TRỰC LỄ TÂN\nNgày: 21/02/2026\nCa trực: tối\n\nGhi nhận liên quan:\n- 19:05: Khách Trần Duy Khánh nhận phòng 307 (đã hoàn tất thủ tục).\n- 19:55: Lễ tân Vũ Mỹ Hạnh lên kiểm tra minibar phòng 307 theo quy trình (sử dụng thẻ master).\n- 23:xx: Lễ tân nhận thông tin có dấu hiệu bất thường tại phòng 307, liên hệ quản lý và báo cơ quan chức năng.\n\nGhi chú:\n- Nhật ký ca trực chỉ ghi các thao tác/quy trình tại quầy và các lần xử lý nghiệp vụ.\n- Dữ liệu mở cửa phòng đối chiếu bằng log thẻ từ hệ thống.",
        evidenceIds: [],
      },
      {
        id: "d8",
        title: "Biên bản niêm phong vật chứng",
        type: "report",
        chapter: 2,
        description: "Niêm phong vật chứng tại phòng 307 (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN NIÊM PHONG, THU GIỮ VẬT CHỨNG\nSố: 307/NP (hư cấu)\nThời gian lập: 00:10 ngày 22/02/2026\nĐịa điểm: Phòng 307, Khách sạn Minh Hà\n\nI. Vật chứng thu giữ/niêm phong (tóm tắt)\n1. Hai ly nước trên bàn (trong đó một ly có vết son) — thu mẫu, niêm phong.\n2. Thẻ từ phòng 307 thu tại hiện trường — niêm phong.\n3. Dữ liệu camera hành lang/bãi xe — sao lưu bản gốc.\n4. Log thẻ từ phòng 307 — trích xuất, xác nhận bản sao.\n\nII. Ghi nhận\n- Không có dấu đột nhập cửa chính; cửa sổ khóa tại thời điểm khám nghiệm.\n- Việc thu giữ được chụp ảnh hiện trạng và lập biên bản theo quy trình (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d9",
        title: "Biên bản lời khai bổ sung / đối chất ngắn",
        type: "statement",
        chapter: 2,
        description: "Đối chiếu lời khai lễ tân với log thẻ từ (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN LỜI KHAI BỔ SUNG / ĐỐI CHẤT NGẮN\nSố: 307/BS-DC (hư cấu)\nThời gian: 22/02/2026\nNgười tham gia: Vũ Mỹ Hạnh (lễ tân); Điều tra viên (hư cấu)\n\nHỏi: Chị xác nhận đã dùng thẻ master lên phòng 307 lúc 19:55 để kiểm tra minibar?\nĐáp: Đúng. Lúc 19:55 tôi dùng thẻ master lên kiểm tra minibar theo quy trình.\n\nHỏi: Log thẻ từ ghi nhận 19:55 mở cửa bằng thẻ master (lễ tân). Điều này khớp lời khai của chị. Chị có mở thêm lần nào không?\nĐáp: Không. Tôi không lên lại phòng 307 và không làm thẻ phụ cho phòng 307.\n\nHỏi: Chị có trao thẻ hoặc thông tin phòng cho ai trong ca trực không?\nĐáp: Không.\n\nHỏi: Chị có muốn bổ sung hay chỉnh sửa điểm nào không?\nĐáp: Không. Tôi khai đúng sự thật.\n\nBiên bản được đọc lại cho người liên quan nghe, xác nhận và ký tên (hư cấu).",
        evidenceIds: [],
      },
      {"id":"d10","code":"C04-TL10","title":"Sao kê chuyển khoản tiền mặt","type":"receipt","chapter":3,"description":"Sao kê trích giao dịch cho thấy Khánh vừa nhận khoản tiền bất thường.","content":"TRÍCH SAO KÊ (HƯ CẤU)\nTài khoản: Trần Duy Khánh\n21:10 02/03 +20.000.000 VNĐ  Nội dung: CT tien gap\nNguồn: Ví điện tử trung gian\nGhi chú: giao dịch nhận tiền mặt qua trung gian","evidenceIds":["e10"]},
      {"id":"d11","code":"C04-TL11","title":"Lời khai bảo vệ bãi xe","type":"statement","chapter":4,"description":"Bảo vệ bãi xe xác nhận Tài rời xe và quay lại trong trạng thái khác thường.","content":"CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI\nNgười khai: Trần Quốc Bình, 33 tuổi, bảo vệ bãi xe.\nHỏi: Tối đó anh thấy ai?\nĐáp: Tôi thấy tài xế họ Phạm rời xe khoảng 23 giờ hơn, mặc áo hoodie tối màu. Một lát sau quay lại, không còn áo hoodie, lên xe ngồi rất lâu.\nHỏi: Anh có thấy anh ta mang gì không?\nĐáp: Có vẻ như cầm một vật gọn trong tay khi về xe.","evidenceIds":["e7","e11"]},
      {"id":"d12","code":"C04-TL12","title":"Biên bản thu giữ áo hoodie","type":"report","chapter":4,"description":"Áo hoodie tối màu được thu giữ trong thùng rác khu bãi xe.","content":"BIÊN BẢN THU GIỮ VẬT CHỨNG (HƯ CẤU)\nThời gian: 22/02/2026 06:40\nĐịa điểm: Thùng rác kỹ thuật gần bãi xe khách sạn Minh Hà\nVật chứng: 01 áo hoodie màu đen, size L, có vết ẩm và mùi cồn sát khuẩn nhẹ.\nGhi chú: thu giữ để giám định sợi vải/DNA.","evidenceIds":["e11"]},
      {"id":"d13","code":"C04-TL13","title":"Nhật ký trực buồng phòng tầng 3","type":"note","chapter":3,"description":"Nhân viên buồng phòng ghi nhận có người mặc áo tối đi nhanh ở hành lang.","content":"NHẬT KÝ TRỰC BUỒNG PHÒNG (HƯ CẤU)\nNgày 21/02/2026\n22:55 Gặp người mặc áo tối đi nhanh ở hành lang tầng 3, tưởng khách.\n23:15 Nghe tiếng cửa đóng mạnh gần khu 307-309.\nNgười ghi: Nguyễn Mai Phương","evidenceIds":["e6"]}
    ],
    evidence: [
      {
        id: "e1",
        label: "Hai ly nước, một ly có son",
        description: "Có người thứ hai từng ở trong phòng.",
        icon: "cup",
        sourceDocId: "d1",
        chapter: 1,
        pointValue: 20,
        sourceExcerpt: "Hai ly nước trên bàn, một ly có vết son.",
      },
      {
        id: "e2",
        label: "Không có dấu đột nhập",
        description: "Người vào phòng dùng thẻ hợp lệ hoặc được mở cửa.",
        icon: "door",
        sourceDocId: "d1",
        chapter: 1,
        pointValue: 20,
        sourceExcerpt: "Không có dấu đột nhập cửa chính."      ,
      },
      {
        id: "e3",
        label: "Thẻ master mở lúc 19:55",
        description: "Lễ tân có mặt ở tầng 3 gần thời điểm Nhung đến.",
        icon: "card",
        sourceDocId: "d2",
        chapter: 1,
        pointValue: 25,
        sourceExcerpt: "19:55 - Mở cửa bằng thẻ master (lễ tân)."      ,
      },
      {
        id: "e4",
        label: "Thẻ phòng mở lúc 23:10",
        description: "Ai đó có thẻ phòng 307 quay lại lúc 23:10.",
        icon: "clock",
        sourceDocId: "d2",
        chapter: 1,
        pointValue: 35,
        critical: true,
        sourceExcerpt: "23:10 - Mở cửa bằng thẻ phòng 307."      ,
      },
      {
        id: "e5",
        label: "Nhung rời lúc 20:15",
        description: "Nhung có ở phòng nhưng rời sớm.",
        icon: "camera",
        sourceDocId: "d3",
        chapter: 2,
        pointValue: 20,
        sourceExcerpt: "20:15 - Nhung rời phòng, đi thang bộ xuống."      ,
      },
      {
        id: "e6",
        label: "Người hoodie vào 23:08 rời 00:40",
        description: "Người thứ hai quay lại đúng khung tấn công.",
        icon: "hoodie",
        sourceDocId: "d3",
        chapter: 2,
        pointValue: 35,
        critical: true,
        sourceExcerpt: "23:08 - Một người mặc áo hoodie đen đội mũ đi vào 307."      ,
      },
      {
        id: "e7",
        label: "Tài xế rời xe mặc hoodie đen",
        description: "Tài có trang phục trùng với người trên camera.",
        icon: "car",
        sourceDocId: "d4",
        chapter: 2,
        pointValue: 35,
        critical: true,
        sourceExcerpt: "23:02 - Tài bước khỏi xe, mang áo hoodie đen."      ,
      },
      {
        id: "e8",
        label: "Lễ tân phủ nhận làm thẻ phụ",
        description: "Nhưng thẻ master đã được dùng lúc 19:55.",
        icon: "statement",
        sourceDocId: "d5",
        chapter: 2,
        pointValue: 20,
        sourceExcerpt: "Tôi không làm thẻ phụ cho phòng 307."      ,
      },
      {
        id: "e9",
        label: "Bản nháp 'là tài xế của...'",
        description: "Nạn nhân nhận ra thủ phạm trước khi bị tấn công.",
        icon: "message",
        sourceDocId: "d6",
        chapter: 3,
        pointValue: 40,
        critical: true,
        sourceExcerpt: "anh mở cửa giúp 5 phút.",
      },
      {"id":"e10","label":"Khánh nhận 20 triệu lúc 21:10","description":"Sao kê cho thấy Khánh nhận 20 triệu ngay trước khung giờ bị tấn công, củng cố động cơ bịt miệng.","icon":"money","sourceDocId":"d10","chapter":3,"pointValue":15,"sourceExcerpt":"+20.000.000 VNĐ  Nội dung: CT tien gap"},
      {"id":"e11","label":"Áo hoodie bị bỏ ở bãi xe","description":"Áo hoodie tối màu được thu giữ ở thùng rác gần bãi xe, khớp mô tả người vào phòng 307.","icon":"shirt","sourceDocId":"d12","chapter":4,"pointValue":20,"critical":true,"sourceExcerpt":"01 áo hoodie màu đen, size L"}
    ],
    dialogues: {
      s1: {
        suspectId: "s1",
        intro: "Sơn giận dữ: 'Tôi không cần tự làm bẩn tay.'",
        options: [
          {
            id: "s1q1",
            label: "Tài xế của ông đâu lúc 23:00?",
            response: "Tôi không theo dõi từng phút. Cậu ta có thể đi hút thuốc.",
            revealNote: "Sơn né tránh.",
          },
        ],
      },
      s2: {
        suspectId: "s2",
        intro: "Mỹ Linh căng thẳng: 'Tôi chỉ làm đúng quy trình.'",
        options: [
          {
            id: "s2q1",
            label: "Cô lên tầng 3 lúc 19:55 để làm gì?",
            response: "Kiểm tra minibar. Là quy trình.",
            revealNote: "Có cơ hội tiếp cận hành lang nhưng không chứng minh vào 307 lúc 23:10.",
          },
        ],
      },
      s3: {
        suspectId: "s3",
        intro: "Tài tránh mắt: 'Tôi ngủ trong xe.'",
        options: [
          {
            id: "s3q1",
            label: "Camera bãi xe thấy anh rời xe lúc 22:50?",
            response: "Tôi... tôi đi mua nước.",
            revealNote: "Không giải thích được áo hoodie và thời gian.",
          },
          {
            id: "s3q2",
            label: "Anh lấy thẻ phòng 307 từ đâu?",
            response: "Tôi không có thẻ!",
            revealNote: "Tú thừa nhận đã chạm khay.",
          },
          {
            id: "s3q3",
            label: "Khánh suýt gửi tin nhắn nhận ra anh.",
            response: "Anh ta vu khống! Ông Sơn không bảo tôi làm gì cả.",
            revealEvidenceIds: ["e9"],
            revealNote: "Động cơ được xác nhận.",
          },
        ],
      },
      s4: {
        suspectId: "s4",
        intro: "Nhung nói: 'Tôi chỉ trao tài liệu và rời đi.'",
        options: [
          {
            id: "s4q1",
            label: "Ly có son là của cô?",
            response: "Có thể là tôi. Tôi uống nước khi gặp anh Khánh.",
            revealNote: "Giải thích ly son, phù hợp việc rời lúc 20:15.",
          },
        ],
      },
      s5: {"suspectId":"s5","intro":"Bảo vệ bãi xe nói ngắn gọn theo ca trực.","options":[{"id":"s5q1","label":"Anh có thấy tài xế Tài tối đó không?","response":"Có. Anh ta rời xe khoảng 23 giờ hơn mặc áo hoodie đen, lát sau quay lại không còn áo hoodie.","revealNote":"Khớp camera bãi xe và vật chứng áo hoodie.","revealEvidenceIds":["e11"]},{"id":"s5q2","label":"Anh có thấy Tài quay về xe lúc mấy giờ?","response":"Khoảng 23:25. Anh ta ngồi trong xe khá lâu.","revealNote":"Củng cố mốc thời gian rời hiện trường."}]},
      s6: {"suspectId":"s6","intro":"Nhân viên buồng phòng còn hơi sợ.","options":[{"id":"s6q1","label":"Chị có thấy ai ở hành lang tầng 3 không?","response":"Khoảng 22:55 tôi thấy người mặc áo tối đi nhanh, tôi tưởng khách.","revealNote":"Gián tiếp khớp thời điểm người áo hoodie rời 307.","revealEvidenceIds":["e6"]},{"id":"s6q2","label":"Chị có nghe gì bất thường không?","response":"Khoảng 23:15 tôi nghe tiếng cửa đóng mạnh gần 307-309.","revealNote":"Mốc thời gian sau vụ việc."}]}
    },
    board_rules: [
      {
        id: "b1",
        a: "e4",
        b: "e6",
        explanation: "Thẻ phòng 307 được dùng lúc 23:10, trùng thời điểm người hoodie vào phòng.",
        unlockNote: "Thủ phạm có thẻ phòng và quay lại lúc 23:08-23:10.",
        points: 70,
      },
      {
        id: "b2",
        a: "e6",
        b: "e7",
        explanation: "Người hoodie vào 307 và Tài xế rời xe mặc hoodie đen cùng khung giờ.",
        unlockNote: "Tài rất có thể là người hoodie.",
        points: 70,
      },
      {
        id: "b3",
        a: "e7",
        b: "e9",
        explanation: "Tài xế là người bị Khánh nhận ra trong bản nháp tin nhắn.",
        unlockNote: "Danh tính thủ phạm được củng cố.",
        points: 60,
      },
    ],
    timeline: [
      { id: "t1", label: "Khánh check-in phòng 307", time: "18:40", order: 1 },
      { id: "t2", label: "Nhung gặp Khánh trong phòng", time: "19:52", order: 2 },
      { id: "t3", label: "Lễ tân dùng thẻ master ở tầng 3", time: "19:55", order: 3 },
      { id: "t4", label: "Nhung rời phòng", time: "20:15", order: 4 },
      { id: "t5", label: "Tài rời bãi xe mặc hoodie đen", time: "22:50", order: 5 },
      { id: "t6", label: "Người hoodie mở phòng 307 bằng thẻ phòng", time: "23:10", order: 6 },
      { id: "t7", label: "Thủ phạm rời phòng", time: "00:40", order: 7 },
    ],
    hints: [
      {
        id: "h1",
        level: 1,
        text: "Ly có son không đồng nghĩa với tấn công; hãy xem ai rời đi và ai quay lại.",
        cost: 30,
        chapter: 1,
      },
      {
        id: "h2",
        level: 2,
        text: "So sánh thời gian mở thẻ phòng với camera hành lang và bãi xe.",
        cost: 60,
        chapter: 2,
      },
      {
        id: "h3",
        level: 3,
        text: "Bản nháp tin nhắn của Khánh gần như gọi thẳng tên thủ phạm.",
        cost: 100,
        chapter: 3,
      },
      {"id":"h4","level":4,"text":"Sao kê d10 cho thấy Khánh nhận 20 triệu lúc 21:10 — điều này giải thích vì sao có người muốn bịt đầu mối.","cost":70,"chapter":3},
      {"id":"h5","level":5,"text":"Áo hoodie thu ở bãi xe (d12) và lời khai bảo vệ bãi xe (d11) khớp với camera d4.","cost":90,"chapter":4}    ],
    verdict_rules: {
      culpritId: "s3",
      motiveKeywords: ["sơn", "bịt đầu mối", "đấu thầu", "lệnh", "bảo vệ ông chủ"],
      methodKeywords: ["thẻ phòng", "hoodie", "đánh", "tấn công", "quay lại phòng"],
      requiredEvidenceIds: ["e4", "e6", "e7", "e9"],
      minEvidenceToPass: 3,
      acceptedCulpritIds: ["s3"],
    },
    solution: {
      culpritId: "s3",
      culpritName: "Phạm Đức Tài",
      motive: "Tài hành động để bảo vệ ông chủ Sơn khỏi cuộc điều tra đấu thầu của Khánh.",
      method: "Tài lấy/ sử dụng thẻ phòng để quay lại 307 lúc 23:10, tấn công Khánh rồi rời đi lúc 00:40.",
      summary:
        "Nhung chỉ là người đến trao tài liệu; thủ phạm thật sự là tài xế của Sơn, người quay lại sau khi hành lang vắng.",
      keyContradictions: [
        "Tài nói ngủ trong xe nhưng camera bãi xe ghi nhận rời xe lúc 22:50.",
        "Bản nháp của Khánh chỉ ra 'tài xế của...'.",
      ],
      evidenceExplanations: [
        { evidenceId: "e4", explanation: "Thủ phạm dùng thẻ phòng 307." },
        { evidenceId: "e6", explanation: "Khung giờ người hoodie ở trong phòng." },
        { evidenceId: "e7", explanation: "Tài trùng trang phục và thời điểm." },
        { evidenceId: "e9", explanation: "Nạn nhân nhận ra thủ phạm." },
      ],
      timelineExplanation: "Nhung rời phòng lúc 20:15, sau đó Tài mới quay lại lúc 23:10 để tấn công Khánh.",
    },
  }),
  base({
    id: "case-005",
    slug: "ho-so-bi-xoa",
    code: "CASE-005",
    cover_image: "/img/case5/thumbnail.png",
    thumb_image: "/img/case5/thumbnail.png",
    title: "Hồ sơ bị xóa",
    subtitle: "Ai đó đã xóa dấu vết, nhưng quên xóa chính mình.",
    description:
      "Mai Thảo Vy, kế toán viên tại Công ty An Phú, bị ngã cầu thang trong tòa nhà văn phòng vào đêm khuya. Vụ việc xảy ra trong bối cảnh công ty đang có căng thẳng nội bộ liên quan đến hồ sơ và trách nhiệm giải trình. Không gian văn phòng sau giờ làm tưởng như vắng lặng, nhưng thực ra vẫn có những người ra vào theo ca, theo quyền truy cập và theo thói quen công việc. Một vụ ngã cầu thang có thể là tai nạn, nhưng trong bối cảnh đó, mọi chi tiết đều cần được kiểm tra lại. Những người liên quan gồm giám đốc vận hành, nhân sự IT, nhân viên kinh doanh và giám đốc tài chính. Mỗi người có mức độ tiếp cận khác nhau với văn phòng, hệ thống máy tính và thông tin nội bộ. Hồ sơ vụ án chạm đến hai lớp dấu vết song song: dấu vết vật lý ở cầu thang và dấu vết hệ thống trong văn phòng. Điều tra viên phải đối chiếu lời khai với log, lịch ra vào và các tài liệu liên quan. Đây không phải vụ án chỉ nhìn vào hiện trường là đủ. Nó đòi hỏi sự kiên nhẫn với những thứ tưởng như khô khan: giờ giấc, quyền truy cập, thao tác máy và quy trình. Câu hỏi cốt lõi là điều gì thực sự đã xảy ra trong đêm hôm đó, và ai có thể đứng sau chuỗi sự việc ấy.",
    location: "Văn phòng Công ty Atlas, Đà Nẵng",
    time_label: "22:58, 05/02/2026",
    difficulty: "hard",
    duration_minutes: 40,
    tags: ["văn phòng", "dữ liệu", "log"],
    sort_order: 60,
    briefing: {
      summary:
        "Kế toán Mai Thảo Vy bị ngã cầu thang tại tòa nhà văn phòng của Công ty An Phú vào tối 07/04/2026. Vụ việc xảy ra sau giờ làm, trong bối cảnh công ty đang chuẩn bị cho một đợt kiểm tra liên quan đến hồ sơ dự án. Vy được phát hiện trong tình trạng bị thương và hồ sơ vụ án được mở để làm rõ nguyên nhân. Bốn nhân vật liên quan gồm Phạm Quốc Hưng (giám đốc vận hành), Lê Gia Minh (nhân viên IT), Trần Yến Linh (nhân viên kinh doanh) và Đỗ Mỹ Châu (giám đốc tài chính). Họ có mối quan hệ công việc khác nhau với Vy và mức độ tiếp cận khác nhau với văn phòng. Hồ sơ ban đầu gồm báo cáo hiện trường, lời khai, trích xuất camera, log truy cập cửa và log hệ thống. Vụ việc đặt ra câu hỏi về sự khác nhau giữa người có quyền, người có mặt và người thực sự thực hiện một hành động. Không gian văn phòng về đêm thường ít người, nhưng hệ thống ghi nhận vẫn có thể kể lại nhiều điều. Điều tra viên cần bình tĩnh đọc các mốc thời gian và tránh nhầm lẫn giữa dữ liệu kỹ thuật với kết luận cuối cùng. Mục tiêu của giai đoạn đầu là dựng lại ai ở đâu, ai làm gì và tài liệu nào có thể kiểm chứng lời kể của từng người.",
      mission: "Tìm ra ai đã gây tai nạn và cố tình xóa hồ sơ để che giấu sai phạm.",
      location: "Văn phòng Công ty Atlas, Đà Nẵng",
      timeLabel: "22:58, 05/02/2026",
      hook: "Hồ sơ có thể bị xóa, nhưng hành vi để lại dấu vết.",
    },
    victim: {
      name: "Mai Thảo Vy",
      age: 34,
      role: "Kế toán trưởng",
      image: "/img/case5/Mai Thảo Vy.png",
      bio: "Phát hiện sai lệch chi phí dự án Bắc Hà.",
      cause: "Ngã cầu thang, chấn thương nặng",
    },
    chapters: [
      { id: "c1", order: 1, title: "Văn phòng đêm", objective: "Xác định điều gì đã bị xóa và đâu là dấu vết có thể tin được." },
      { id: "c2", order: 2, title: "Ai có quyền?", objective: "Xác định ai có quyền truy cập và động cơ." },
      { id: "c3", order: 3, title: "Dấu vết số", objective: "Chứng minh ai đã dùng tài khoản và tạo cú ngã." },
      { id: "c4", order: 4, title: "Vật chứng bổ sung", objective: "Rà vật chứng vật lý và ghi chép xử lý hậu quả." },
      { id: "c5", order: 5, title: "Kết luận", objective: "Chốt thủ phạm, động cơ và chuỗi hành vi." },
    ],
    suspects: [
      {
        id: "s1",
        name: "Phan Quốc Hưng",
        avatar: "/img/case5/Phan Quốc Hưng.png",
        age: 47,
        role: "Giám đốc dự án",
        bio: "Chịu trách nhiệm dự án Bắc Hà có sai lệch.",
        alibi: "Nói đã về nhà lúc 21:30.",
        motive: "Bị Vy báo cáo sai phạm.",
      },
      {
        id: "s2",
        name: "Trần Khánh Linh",
        avatar: "/img/case5/Trần Khánh Linh.png",
        age: 29,
        role: "IT nội bộ",
        bio: "Quản trị hệ thống và camera.",
        alibi: "Nói đang làm việc ở phòng server tầng 2.",
        motive: "Có thể bị lộ vì cấp quyền sai.",
      },
      {
        id: "s3",
        name: "Đoàn Nhật Minh",
        avatar: "/img/case5/Đoàn Nhật Minh.png",
        age: 33,
        role: "Trợ lý giám đốc",
        bio: "Thường xuyên dùng máy của Hưng và biết mật khẩu chung.",
        alibi: "Nói đi gửi tài liệu ở tầng 1 lúc 22:40.",
        motive: "Thực thi lệnh và liên quan ký chứng từ.",
      },
      {
        id: "s4",
        name: "Lưu Bảo Châu",
        avatar: "/img/case5/Lưu Bảo Châu.png",
        age: 26,
        role: "Nhân viên kế toán",
        bio: "Sợ bị quy trách nhiệm vì nhập số liệu theo chỉ đạo.",
        alibi: "Nói đã về lúc 20:00.",
        motive: "Sợ mất việc.",
      },
      {"id":"s5","name":"Lê Gia Minh","avatar":"/img/case5/Lê Gia Minh.png","age":31,"role":"Nhân viên IT","bio":"Nhân viên IT trực hệ thống, biết mật khẩu máy chủ cục bộ và hỗ trợ reset mật khẩu.","alibi":"Nói ở phòng server tầng 2 trong khung giờ sự việc.","motive":"Bị nghi nếu hệ thống bị lạm dụng nhưng không có động cơ tài chính trực tiếp.","traits":["kỹ thuật","cẩn thận","hay phòng thủ"]},
      {"id":"s6","name":"Ngô Thị Hạnh","avatar":"/img/case5/Ngô Thị Hạnh.png","age":42,"role":"Nhân viên tạp vụ","bio":"Lao công ca tối, có thể nhìn thấy người đi lại ở hành lang.","alibi":"Làm vệ sinh tầng 1-2, không lên tầng 3 sau 22:30.","motive":"Không có mâu thuẫn với nạn nhân.","traits":["thật thà","sợ chuyện","quan sát"]}
    ],
    documents: [
      {
        id: "d1",
        
        title: "Biên bản hiện trường",
        type: "report",
        chapter: 1,
        description: "Cầu thang tầng 3-2.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN KHÁM NGHIỆM HIỆN TRƯỜNG\nSố: 55/BB-KNHT (hư cấu)\nThời gian lập: 23:30 ngày 07/04/2026\nĐịa điểm: Cầu thang bộ tầng 3, Tòa nhà văn phòng Công ty An Phú\n\nI. Tiếp nhận\nTổ công tác nhận tin báo có nhân viên bị ngã cầu thang trong giờ làm muộn.\n\nII. Mô tả hiện trường\nVy nằm ở chân cầu thang. Giày cao gót bên phải bị gãy quai. Có vết trượt dài trên bậc thang.\nCamera cầu thang mất tín hiệu từ 22:55 đến 23:05.\n\nIII. Ghi nhận\nKhu vực cầu thang được phong tỏa để khám nghiệm. Thu thập camera, log thẻ từ và log hệ thống liên quan.\nBiên bản lập xong lúc 00:05 ngày 08/04/2026 (hư cấu).\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Biên bản được lập tại khu vực cầu thang bộ tầng 3, nơi phát hiện nạn nhân Mai Thảo Vy.\n- Các dấu hiệu tại hiện trường (giày cao gót gãy quai, vết trượt dài trên bậc thang) được ghi nhận để phục vụ giám định cơ học/tai nạn.\n- Mốc “camera cầu thang mất tín hiệu từ 22:55 đến 23:05” là dữ liệu quan trọng cần đối chiếu với thẻ ra vào và log hệ thống.\n- Khu vực được phong tỏa để tránh làm biến dạng dấu vết trước khi hoàn tất thu thập.",
        evidenceIds: ["e1", "e2"],
      },
            {
        id: "d1p1",
        title: "Ảnh hiện trường",
        type: "photo",
        chapter: 1,
        description: "",
        image: "/img/ho-so-bi-xoa/doc-d1.png",
        content: "-",
      },
      {
        id: "d1p2",
        title: "Ảnh hiện trường",
        type: "photo",
        chapter: 1,
        description: "",
        image: "/img/ho-so-bi-xoa/doc-d1b.png",
        content: "-",
      },
{
        id: "d2",
        title: "Log hệ thống",
        type: "report",
        chapter: 1,
        description: "Log đăng nhập máy Vy.",
        content:
          'CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nLOG HỆ THỐNG\nSố: CASE-005-HS (hư cấu)\nNguồn: Hệ thống máy chủ Công ty An Phú\nThời gian trích xuất: 07-08/04/2026 (hư cấu)\n\nNỘI DUNG GHI NHẬN:\n22:48 - Vy đăng nhập máy kế toán.\n23:01 - Thư mục "Dự án An Phú" bị xóa.\n23:02 - Đăng nhập tài khoản Vy kết thúc.\n23:05 - Phiên remote từ máy IT-ADMIN-02 kết nối lại bằng tài khoản Vy.\n\nGhi chú: Log được xuất từ hệ thống, cần đối chiếu với lời khai và quyền truy cập.\n\nGHI CHÚ:\n- Tài liệu phục vụ công tác điều tra/giảng dạy (hư cấu).\n- Thông tin được giữ nguyên theo nội dung ghi nhận ban đầu.\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Dữ liệu log được trích xuất từ hệ thống máy chủ Công ty An Phú cho khung thời gian liên quan tối 07/04/2026.\n- Các mốc 22:48, 23:01, 23:02, 23:05 cần được đọc theo trình tự để phân biệt tài khoản đăng nhập và phiên truy cập từ xa.\n- Việc “đăng nhập tài khoản Vy kết thúc” và “phiên remote từ máy IT-ADMIN-02 kết nối lại bằng tài khoản Vy” là hai sự kiện khác nhau về mặt kỹ thuật.\n- Log chỉ phản ánh hoạt động hệ thống; cần đối chiếu với lời khai nhân sự IT và dữ liệu ra vào/camera.',
        evidenceIds: ["e3", "e4"],
      },
      {
        id: "d3",
        title: "Thẻ ra vào",
        type: "report",
        chapter: 2,
        description: "Log thẻ từ.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nTHẺ RA VÀO TÒA NHÀ\nSố: CASE-005-HS (hư cấu)\nNguồn: Hệ thống kiểm soát ra vào tòa nhà\nThời gian: 07/04/2026 (hư cấu)\n\nNỘI DUNG GHI NHẬN:\n21:10 - Hưng ra cổng (lần 1).\n21:28 - Hưng ra cổng.\n21:55 - Châu ra cổng.\n22:20 - Vy vào lại tầng văn phòng.\n22:50 - Minh quẹt thẻ vào cầu thang tầng 3.\n\nGHI CHÚ:\n- Tài liệu phục vụ công tác điều tra/giảng dạy (hư cấu).\n- Thông tin được giữ nguyên theo nội dung ghi nhận ban đầu.\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Dữ liệu thẻ ra vào được trích từ hệ thống kiểm soát của tòa nhà cho ngày 07/04/2026.\n- Các mốc 21:10, 21:28 (Hưng), 21:55 (Châu), 22:20 (Vy), 22:50 (Minh) được dùng để dựng lại trình tự có mặt.\n- Ghi nhận “Hưng ra cổng (lần 1)” và mốc 21:28 cần được đọc cùng nhau khi đối chiếu lời khai.\n- Dữ liệu thẻ ra vào phản ánh thao tác quẹt thẻ tại điểm kiểm soát, không thay cho toàn bộ hành trình di chuyển trong tòa nhà.",
        evidenceIds: ["e5", "e6"],
      },
      {
        id: "d4",
        title: "Lời khai IT",
        type: "statement",
        chapter: 2,
        description: "Linh khai.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI\nSố: 55/BB-LK (hư cấu)\nThời gian: 01:10 ngày 08/04/2026\nĐịa điểm: Cơ quan điều tra (hư cấu)\nNgười khai: Lê Gia Minh (nhân viên IT)\nCán bộ ghi lời khai: Điều tra viên (hư cấu)\n\nI. Thông tin người khai\n- Họ tên: Lê Gia Minh.\n- Vai trò: nhân viên IT Công ty An Phú, có quyền hỗ trợ kỹ thuật hệ thống/máy trạm.\n\nII. Nội dung hỏi - đáp\nHỏi: Tối xảy ra sự việc anh ở đâu và có dùng tài khoản của Vy không?\nĐáp: Tôi ở phòng server. Tôi có remote tool nhưng không dùng tài khoản Vy. Ai cũng biết máy IT-ADMIN-02 để mở.\n\nHỏi: Anh có hỗ trợ ai liên quan đến mật khẩu trong ngày hôm đó không?\nĐáp: Minh có nhờ tôi reset mật khẩu máy Hưng chiều hôm đó.\n\nHỏi: Anh có biết ai khác sử dụng máy IT-ADMIN-02 trong tối đó không?\nĐáp: Tôi chỉ trình bày phạm vi tôi biết và đã nêu ở trên; việc ai sử dụng cụ thể cần đối chiếu log hệ thống và camera.\n\nIII. Xác nhận\n\nHỏi: Việc reset mật khẩu máy Hưng chiều hôm đó được thực hiện theo yêu cầu nào?\nĐáp: Tôi thực hiện theo yêu cầu hỗ trợ kỹ thuật được nêu trong phần trình bày ở trên.\n\nHỏi: Sau khi hỗ trợ reset mật khẩu, anh có tiếp tục truy cập máy Hưng hay tài khoản liên quan không?\nĐáp: Không, tôi không tiếp tục truy cập.\n\nHỏi: Anh có muốn bổ sung hay chỉnh sửa điểm nào trong lời khai này không?\nĐáp: Không. Tôi đã khai đúng sự thật.\n\nLời khai đã được đọc lại cho người khai nghe, cùng xác nhận là đúng (hư cấu).",
        evidenceIds: ["e7"],
      },
      {
        id: "d5",
        title: "Email dự thảo của Vy",
        type: "email",
        chapter: 2,
        description: "Email chưa gửi.",
        content:
          'PHỤ LỤC HỒ SƠ (HƯ CẤU)\nEmail dự thảo của Vy\nNguồn: Hộp thư nội bộ (bản phục hồi/trích) (hư cấu)\n\nEmail dự thảo (chưa gửi):\n"Anh Hưng, em đã đối chiếu đủ chứng từ. Nếu không giải trình, em sẽ trình ban giám đốc sáng mai."\n\nGhi chú đính kèm trong hồ sơ nội bộ:\n- Hồ sơ đối chiếu có ghi nhận ông Hưng và Minh ký xác nhận chi phí khống.\n\nTrạng thái: bản nháp, chưa có dấu hiệu đã gửi.\n\n(Phụ lục lưu hồ sơ - hư cấu)',
        evidenceIds: ["e8"],
      },
      {
        id: "d6",
        image: "/img/ho-so-bi-xoa/doc-d6.png",
        title: "Camera hành lang tầng 3",
        type: "report",
        chapter: 3,
        description: "Camera còn hoạt động.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nCAMERA HÀNH LANG TẦNG 3\nSố: CASE-005-HS (hư cấu)\nNguồn: Camera hành lang tầng 3, tòa nhà văn phòng\nThời gian: 07/04/2026 (hư cấu)\n\nNỘI DUNG GHI NHẬN:\n22:49 - Minh đi từ phòng giám đốc về phía cầu thang.\n22:57 - Minh quay lại hướng phòng IT.\n23:06 - Minh đi xuống từ cầu thang.\nCầu thang không có góc quay trực tiếp.\n\nGhi chú: Dữ liệu camera cần đối chiếu với log thẻ ra vào và lời khai.\n\nGHI CHÚ:\n- Tài liệu phục vụ công tác điều tra/giảng dạy (hư cấu).\n- Thông tin được giữ nguyên theo nội dung ghi nhận ban đầu.\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Trích xuất camera hành lang tầng 3 phục vụ đối chiếu với log thẻ ra vào và lời khai nhân sự.\n- Các mốc 22:49, 22:57, 23:06 cho thấy hướng di chuyển của Minh trong hành lang theo dữ liệu hình ảnh.\n- Ghi nhận “Cầu thang không có góc quay trực tiếp” là giới hạn của dữ liệu camera tại khu vực này.\n- Cần đối chiếu chuỗi mốc camera với thời điểm camera cầu thang mất tín hiệu trong biên bản hiện trường.",
        evidenceIds: ["e9", "e10"],
      },
      {
        id: "d7",
        title: "Hóa đơn ăn tối",
        type: "receipt",
        chapter: 1,
        description: "Hóa đơn trong túi áo khoác của Mai Thảo Vy (hư cấu).",
        content:
          "HÓA ĐƠN THANH TOÁN (HƯ CẤU)\nCơm Văn Phòng 24H - CN Quận 1\nNgày: 07/04/2026  19:42\n--------------------------------\n1x Cơm gà xối mỡ        45.000\n1x Trà chanh             15.000\n1x Nước suối             10.000\n--------------------------------\nTạm tính                 70.000\nThanh toán: Tiền mặt\nMã HĐ: VP24H-0704-1942\n\nCảm ơn quý khách!",
        evidenceIds: [],
      },
      {
        id: "d8",
        title: "Đơn trình báo sự việc",
        type: "report",
        chapter: 1,
        description: "Ghi nhận trình báo sự việc tại tòa nhà văn phòng (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nPHIẾU TIẾP NHẬN TIN BÁO / TRÌNH BÁO\nSố: 55/TN (hư cấu)\nThời gian tiếp nhận: 23:10 ngày 07/04/2026\nCán bộ tiếp nhận: Trực ban (hư cấu)\n\nI. Nguồn tin báo\n- Trình báo từ bảo vệ tòa nhà văn phòng Công ty An Phú.\n\nII. Nội dung trình báo\n- Phát hiện nhân viên Mai Thảo Vy bị ngã tại khu vực cầu thang bộ tầng 3 trong giờ làm muộn.\n- Đã gọi cấp cứu và báo quản lý tòa nhà.\n\nIII. Xử lý ban đầu\n- Điều phối tổ công tác đến hiện trường.\n- Yêu cầu phong tỏa khu vực cầu thang, giữ nguyên hiện trạng và dữ liệu camera/log liên quan.",
        evidenceIds: [],
      },
      {
        id: "d9",
        title: "Biên bản niêm phong vật chứng",
        type: "report",
        chapter: 2,
        description: "Niêm phong vật chứng và dữ liệu điện tử liên quan (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN NIÊM PHONG, THU GIỮ VẬT CHỨNG\nSố: 55/NP (hư cấu)\nThời gian lập: 00:30 ngày 08/04/2026\nĐịa điểm: Tòa nhà văn phòng Công ty An Phú\n\nI. Vật chứng/ dữ liệu thu giữ (tóm tắt)\n1. Dữ liệu camera hành lang tầng 3 và các điểm liên quan — sao lưu bản gốc.\n2. Log hệ thống máy chủ (khoảng thời gian liên quan) — trích xuất, niêm phong bản sao.\n3. Dữ liệu thẻ ra vào tòa nhà ngày 07/04/2026 — trích xuất.\n4. Vật dụng cá nhân tại hiện trường (theo biên bản hiện trường) — ghi nhận/thu giữ theo quy trình.\n\nII. Ghi nhận\n- Việc thu giữ dữ liệu điện tử được thực hiện có lập nhật ký thao tác.\n- Vật chứng được bảo quản để phục vụ đối chiếu và giám định khi cần (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d10",
        title: "Biên bản lời khai bổ sung / đối chất ngắn",
        type: "statement",
        chapter: 2,
        description: "Đối chiếu lời khai IT với log hệ thống (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN LỜI KHAI BỔ SUNG / ĐỐI CHẤT NGẮN\nSố: 55/BS-DC (hư cấu)\nThời gian: 08/04/2026\nNgười tham gia: Lê Gia Minh (IT); Điều tra viên (hư cấu)\n\nHỏi: Anh xác nhận tối 07/04 anh ở phòng server và có dùng remote tool?\nĐáp: Đúng. Tôi ở phòng server. Tôi có remote tool nhưng không dùng tài khoản Vy.\n\nHỏi: Log hệ thống ghi nhận 23:05 phiên remote từ máy IT-ADMIN-02 kết nối lại bằng tài khoản Vy. Anh giải thích?\nĐáp: Máy IT-ADMIN-02 là máy quản trị. Tôi đã nói ai cũng biết máy IT-ADMIN-02 để mở. Tôi không xác nhận mình là người dùng tài khoản Vy trong phiên đó.\n\nHỏi: Anh có nhắc việc reset mật khẩu máy Hưng chiều hôm đó không?\nĐáp: Có. Minh có nhờ tôi reset mật khẩu máy Hưng chiều hôm đó.\n\nHỏi: Anh có muốn bổ sung hay chỉnh sửa điểm nào không?\nĐáp: Không.\n\nBiên bản được đọc lại cho người liên quan nghe, xác nhận và ký tên (hư cấu).",
        evidenceIds: [],
      },
      {"id":"d12","code":"C05-TL12","title":"Tờ ghi tay trong thùng rác phòng IT","type":"handwriting","chapter":4,"description":"Tờ ghi tay nhắc xử lý log và cáp ổ cứng (hư cấu).","content":"TỜ GHI TAY (HƯ CẤU)\n- xóa log cầu thang\n- cất áo\n- trả USB\n- đừng mở email draft","evidenceIds":["e11"]},
      {"id":"d13","code":"C05-TL13","title":"Biên bản thu giữ mảnh vải","type":"report","chapter":4,"description":"Mảnh vải sợi xanh đậm mắc ở tay vịn cầu thang tầng 3.","content":"BIÊN BẢN THU GIỮ VẬT CHỨNG (HƯ CẤU)\nĐịa điểm: tay vịn cầu thang tầng 3\nVật chứng: mảnh vải sợi xanh đậm, kích thước nhỏ\nGhi chú: thu giữ để đối chiếu trang phục nghi can.","evidenceIds":["e12"]},
      {"id":"d14","code":"C05-TL14","title":"Lời khai nhân viên tạp vụ","type":"statement","chapter":4,"description":"Nhân viên tạp vụ nghe tiếng động mạnh ở cầu thang.","content":"CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI\nNgười khai: Ngô Thị Hạnh, 42 tuổi, tạp vụ.\nHỏi: Chị có nghe gì không?\nĐáp: Khoảng gần 23 giờ tôi nghe một tiếng động mạnh như vật rơi ở cầu thang phía trên, nhưng tôi sợ nên không lên.","evidenceIds":["e12"]}
    ],
    evidence: [
      {
        id: "e1",
        label: "Camera cầu thang mất tín hiệu",
        description: "Camera bị mất đúng khung thời gian tai nạn.",
        icon: "camera",
        sourceDocId: "d1",
        chapter: 1,
        pointValue: 25,
      },
      {
        id: "e2",
        label: "Dấu trượt trên bậc thang",
        description: "Cho thấy có va chạm mạnh, không đơn thuần trượt tự nhiên.",
        icon: "stairs",
        sourceDocId: "d1",
        chapter: 1,
        pointValue: 20,
        sourceExcerpt: "Có vết trượt dài trên bậc thang."      ,
      },
      {
        id: "e3",
        label: "Hồ sơ bị xóa bằng tài khoản Vy",
        description: "Ai đó dùng tài khoản Vy để xóa sau tai nạn.",
        icon: "file",
        sourceDocId: "d2",
        chapter: 1,
        pointValue: 35,
        critical: true,
        sourceExcerpt: "Thư mục \"Dự án An Phú\" bị xóa."      ,
      },
      {
        id: "e4",
        label: "Phiên remote từ IT-ADMIN-02",
        description: "Việc xóa không thực hiện trực tiếp trên máy Vy.",
        icon: "remote",
        sourceDocId: "d2",
        chapter: 1,
        pointValue: 40,
        critical: true,
        sourceExcerpt: "23:05 - Phiên remote từ máy IT-ADMIN-02 kết nối lại bằng tài khoản Vy."      ,
      },
      {
        id: "e5",
        label: "Minh có mặt ở tầng 3 lúc 22:50",
        description: "Minh ở đúng vị trí trước tai nạn.",
        icon: "badge",
        sourceDocId: "d3",
        chapter: 2,
        pointValue: 30,
        critical: true,
        sourceExcerpt: "22:50 - Minh quẹt thẻ vào cầu thang tầng 3."      ,
      },
      {
        id: "e6",
        label: "Hưng và Châu đã ra khỏi tòa nhà",
        description: "Loại trừ hai người này khỏi hiện trường.",
        icon: "exit",
        sourceDocId: "d3",
        chapter: 2,
        pointValue: 20,
        sourceExcerpt: "21:28 - Hưng ra cổng."      ,
      },
      {
        id: "e7",
        label: "Minh biết dùng máy IT/admin",
        description: "Minh có cơ hội tiếp cận hệ thống.",
        icon: "key",
        sourceDocId: "d4",
        chapter: 2,
        pointValue: 20,
        sourceExcerpt: "Tôi có remote tool nhưng không dùng tài khoản Vy."      ,
      },
      {
        id: "e8",
        label: "Email nháp tố cáo Hưng và Minh",
        description: "Động cơ trực tiếp cho Minh.",
        icon: "mail",
        sourceDocId: "d5",
        chapter: 2,
        pointValue: 35,
        critical: true,
        sourceExcerpt: "em sẽ trình ban giám đốc sáng mai."      ,
      },
      {
        id: "e9",
        label: "Minh đi về phía cầu thang lúc 22:49",
        description: "Minh ở gần cầu thang ngay trước vụ ngã.",
        icon: "walk",
        sourceDocId: "d6",
        chapter: 3,
        pointValue: 30,
        critical: true,
        sourceExcerpt: "22:49 - Minh đi từ phòng giám đốc về phía cầu thang."      ,
      },
      {
        id: "e10",
        label: "Minh xuống cầu thang lúc 23:06",
        description: "Minh xuất hiện ngay sau tai nạn, trước khi Linh đến.",
        icon: "run",
        sourceDocId: "d6",
        chapter: 3,
        pointValue: 35,
        critical: true,
        sourceExcerpt: "23:06 - Minh đi xuống từ cầu thang."      ,
      },
      {"id":"e11","label":"Tờ ghi tay nhắc xóa log cầu thang","description":"Tờ ghi tay trong thùng rác phòng IT cho thấy ý định che giấu dấu vết sau sự cố.","icon":"note","sourceDocId":"d12","chapter":4,"pointValue":15,"sourceExcerpt":"- xóa log cầu thang"},
      {"id":"e12","label":"Mảnh vải xanh đậm ở tay vịn","description":"Mảnh vải sợi xanh đậm thu tại tay vịn cầu thang là dấu vết vật lý cần đối chiếu.","icon":"shirt","sourceDocId":"d13","chapter":4,"pointValue":15,"sourceExcerpt":"mảnh vải sợi xanh đậm, kích thước nhỏ"}
    ],
    dialogues: {
      s1: {
        suspectId: "s1",
        intro: "Hưng nói qua điện thoại: 'Tôi đã về nhà. Mọi việc ở văn phòng để trợ lý xử lý.'",
        options: [
          {
            id: "s1q1",
            label: "Anh biết Vy định báo cáo không?",
            response: "Tôi nghe nói có hiểu lầm. Nhưng tôi không ở đó.",
            revealNote: "Động cơ có, alibi thẻ ra vào mạnh.",
          },
        ],
      },
      s2: {
        suspectId: "s2",
        intro: "Linh mệt mỏi: 'Tôi quản trị hệ thống nhưng không có lý do hại cô Vy.'",
        options: [
          {
            id: "s2q1",
            label: "Ai có thể dùng IT-ADMIN-02?",
            response: "Phòng server không khóa chặt. Minh hay vào đó gửi tài liệu và dùng máy.",
            revealNote: "Mở khả năng Minh dùng máy IT.",
          },
          {
            id: "s2q2",
            label: "Camera cầu thang tắt do ai?",
            response: "Có thể bị ngắt thủ công tại hộp kỹ thuật tầng 3.",
            revealNote: "Kẻ gây án cần biết vị trí kỹ thuật hoặc có thời gian.",
          },
        ],
      },
      s3: {
        suspectId: "s3",
        intro: "Minh phân bua: 'Tôi chỉ đi gửi tài liệu. Tôi không biết gì về log máy tính.'",
        options: [
          {
            id: "s3q1",
            label: "Anh ở đâu từ 22:50 đến 23:06?",
            response: "Tôi đi xuống tầng 1 rồi quay lên. Camera chắc không thấy rõ.",
            revealNote: "Câu trả lời mơ hồ, mâu thuẫn với camera.",
          },
          {
            id: "s3q2",
            label: "Anh có dùng máy IT-ADMIN-02 không?",
            response: "Tôi có ngồi đó chờ in tài liệu thôi, không đăng nhập gì.",
            revealNote: "Phủ nhận, nhưng log thẻ cho thấy có người dùng thẻ phòng.",
          },
          {
            id: "s3q3",
            label: "Vy sắp tố cáo anh và Hưng.",
            response: "Cô ấy ép tôi! Nhưng tôi không đẩy ai cả.",
            revealNote: "Tài tự nhắc đến Sơn khi chưa bị hỏi trực tiếp.",
          },
        ],
      },
      s4: {
        suspectId: "s4",
        intro: "Châu sợ hãi: 'Em về lúc 20:00. Em không dám ở lại khuya.'",
        options: [
          {
            id: "s4q1",
            label: "Em có biết hồ sơ Bắc Hà sai không?",
            response: "Em chỉ nhập theo yêu cầu. Vy chị ấy mới là người kiểm tra.",
            revealNote: "Châu không có cơ hội hiện trường.",
          },
        ],
      },
      s5: {"suspectId":"s5","intro":"Nhân viên IT căng thẳng nhưng trả lời kỹ thuật.","options":[{"id":"s5q1","label":"Anh có hỗ trợ Minh reset mật khẩu máy Hưng không?","response":"Có, chiều hôm đó Minh có nhờ tôi reset mật khẩu máy Hưng.","revealNote":"Củng cố lời khai về quyền truy cập gián tiếp của Minh.","revealEvidenceIds":["e4"]},{"id":"s5q2","label":"Máy IT-ADMIN-02 dùng để làm gì?","response":"Đó là máy quản trị. Ai biết quyền truy cập có thể dùng, nhưng phải có lý do.","revealNote":"Máy quản trị là nguồn phiên remote 23:05."}]},
      s6: {"suspectId":"s6","intro":"Nhân viên tạp vụ nói nhỏ, có vẻ sợ.","options":[{"id":"s6q1","label":"Chị có nghe gì ở cầu thang không?","response":"Khoảng gần 23 giờ tôi nghe tiếng động mạnh như vật rơi ở cầu thang phía trên.","revealNote":"Khớp mốc thời gian tai nạn.","revealEvidenceIds":["e12"]},{"id":"s6q2","label":"Chị có lên tầng 3 không?","response":"Không, tôi sợ nên không lên.","revealNote":"Nhân chứng gián tiếp."}]}
    },
    board_rules: [
      {
        id: "b1",
        a: "e3",
        b: "e4",
        explanation:
          "Hồ sơ bị xóa bằng tài khoản Vy nhưng thực chất qua remote từ IT-ADMIN-02: đây là hành vi giả mạo thao tác.",
        unlockNote: "Thủ phạm không chỉ gây tai nạn mà còn che dấu dữ liệu.",
        points: 70,
      },
      {
        id: "b2",
        a: "e5",
        b: "e9",
        explanation: "Minh có mặt ở tầng 3 và đi về phía cầu thang ngay trước khi Vy ngã.",
        unlockNote: "Minh có cơ hội gây tai nạn.",
        points: 60,
      },
      {
        id: "b3",
        a: "e8",
        b: "e10",
        explanation: "Email nháp tố cáo Minh tạo động cơ; Minh xuất hiện ngay sau tai nạn.",
        unlockNote: "Động cơ và cơ hội đều chỉ về Minh.",
        points: 70,
      },
    ],
    timeline: [
      { id: "t1", label: "Hưng rời tòa nhà", time: "21:28", order: 1 },
      { id: "t2", label: "Vy lưu email nháp tố cáo", time: "22:39", order: 2 },
      { id: "t3", label: "Vy đăng nhập máy tính", time: "22:41", order: 3 },
      { id: "t4", label: "Minh đi về phía cầu thang tầng 3", time: "22:49", order: 4 },
      { id: "t5", label: "Vy rời phòng kế toán với laptop", time: "22:54", order: 5 },
      { id: "t6", label: "Camera cầu thang mất tín hiệu / Vy ngã", time: "22:55-22:58", order: 6 },
      { id: "t7", label: "Hồ sơ BacHa_Audit bị xóa qua remote IT-ADMIN-02", time: "23:01", order: 7 },
      { id: "t8", label: "Minh xuống cầu thang, sau đó Linh đến", time: "23:06-23:10", order: 8 },
    ],
    hints: [
      { id: "h1", level: 1, text: "Người đã rời tòa nhà không thể trực tiếp gây tai nạn.", cost: 30, chapter: 1 },
      { id: "h2", level: 2, text: "'Tài khoản Vy xóa file' không có nghĩa Vy là người xóa.", cost: 60, chapter: 2 },
      {
        id: "h3",
        level: 3,
        text: "Minh có động cơ trong email nháp, có mặt ở tầng 3, và có cơ hội dùng IT-ADMIN-02 để xóa hồ sơ.",
        cost: 100,
        chapter: 3,
      },
      {"id":"h4","level":4,"text":"Tờ ghi tay d12 và mảnh vải d13 là dấu vết hậu quả; không tự chứng minh danh tính nhưng hỗ trợ chuỗi hành vi.","cost":80,"chapter":4}    ],
    verdict_rules: {
      culpritId: "s3",
      motiveKeywords: ["tố cáo", "chứng từ", "chi phí khống", "bị lộ", "hưng"],
      methodKeywords: ["đẩy", "cầu thang", "xóa hồ sơ", "remote", "it-admin", "giả mạo"],
      requiredEvidenceIds: ["e3", "e4", "e5", "e8", "e10"],
      minEvidenceToPass: 4,
      acceptedCulpritIds: ["s3"],
    },
    solution: {
      culpritId: "s3",
      culpritName: "Đoàn Nhật Minh",
      motive: "Minh bị Vy nêu tên trong email nháp tố cáo chi phí khống cùng Hưng.",
      method:
        "Minh chặn Vy ở cầu thang tầng 3, gây cú ngã, sau đó dùng IT-ADMIN-02 để remote vào phiên tài khoản Vy và xóa hồ sơ BacHa_Audit.",
      summary: "Đây là vụ che giấu sai phạm: tai nạn hiện trường kết hợp với xóa dấu vết số.",
      keyContradictions: [
        "Minh nói đi gửi tài liệu nhưng camera thấy đi về phía cầu thang và xuất hiện sau tai nạn.",
        "Tài khoản Vy bị dùng để xóa file nhưng truy cập thực tế từ IT-ADMIN-02.",
      ],
      evidenceExplanations: [
        { evidenceId: "e3", explanation: "Vỏ bọc: xóa file dưới tên Vy." },
        { evidenceId: "e4", explanation: "Dấu vết kỹ thuật chỉ ra máy IT-ADMIN-02." },
        { evidenceId: "e5", explanation: "Minh có mặt tại tầng 3." },
        { evidenceId: "e8", explanation: "Động cơ trực tiếp." },
        { evidenceId: "e10", explanation: "Minh xuất hiện ngay sau tai nạn." },
      ],
      timelineExplanation:
        "Minh gây tai nạn trong khoảng 22:55-22:58 rồi quay sang phòng IT để xóa hồ sơ qua remote trước khi bị phát hiện.",
    },
  }),
  base({
    id: "case-006",
    slug: "tieng-dan-luc-nua-dem",
    code: "CASE-006",
    flowVersion: 2,
    title: "Tiếng đàn lúc nửa đêm",
    subtitle: "Bản nhạc cuối cùng trong căn phòng khóa kín",
    description:
      "Nhạc sĩ Trần Minh Kha được phát hiện tử vong trong phòng nhạc tại biệt thự của mình ở Huế. Phòng nhạc là không gian riêng, nơi ông sáng tác, luyện đàn và tiếp một số người thân quen. Vụ việc xảy ra vào đêm 24/11/2025, trong bối cảnh những người trong nhà đều có lịch trình và lời kể riêng. Điểm khiến vụ án trở nên đặc biệt là tiếng đàn được nhắc đến như một dấu mốc của đêm đó. Âm thanh ấy, với người trong nhà, vừa quen thuộc vừa gây ám ảnh. Nhưng trong điều tra, một ký ức nghe được không tự động trở thành bằng chứng. Xung quanh nạn nhân là bốn người có mối quan hệ gần: vợ, học trò, em trai và người giúp việc. Mỗi người có cách nhìn khác nhau về Kha, về âm nhạc của ông và về đêm xảy ra vụ việc. Hồ sơ vụ án mở ra từ hiện trường phòng nhạc, các lời khai và những tài liệu liên quan đến thời gian, âm thanh, lịch sinh hoạt. Đây là một vụ án nơi cảm giác “có vẻ đúng” rất nguy hiểm. Điều tra viên cần giữ khoảng cách với ấn tượng ban đầu, đọc kỹ từng tài liệu và tự hỏi điều gì có thể kiểm chứng được. Một câu chuyện đẹp về đêm khuya và tiếng đàn chưa chắc là câu chuyện thật.",
    cover_image: "/img/case6/thumbnail.png",
    thumb_image: "/img/case6/thumbnail.png",
    location: "Biệt thự Thiên Cầm, Đà Lạt",
    time_label: "Đêm 14/11/2026",
    difficulty: "medium",
    duration_minutes: 35,
    tags: ["locked-room", "alibi", "music", "inheritance"],
    status: "published",
    is_daily: 0,
    is_featured: 1,
    sort_order: 60,
    unlock_at: null,
    published_at: Date.now(),
    created_at: Date.now(),
    updated_at: Date.now(),

    briefing: {
      summary:
        "Nhạc sĩ Trần Minh Kha được phát hiện tử vong trong phòng nhạc tại tư gia ở TP. Huế, vào đêm 24/11/2025. Ông sống cùng gia đình và có một số người thân quen thường lui tới để học nhạc hoặc hỗ trợ công việc. Căn phòng nhạc là không gian quen thuộc, được gắn với hình ảnh của Kha suốt nhiều năm. Vụ việc xảy ra trong bối cảnh trước đó ông có những kế hoạch cá nhân quan trọng và các mối quan hệ gia đình không hoàn toàn bằng phẳng. Hồ sơ liên quan gồm bốn nhân vật: Lê Hà My (vợ), Phạm Quỳnh Anh (học trò), Trần Minh Đức (em trai) và Võ Thị Hạnh (người giúp việc). Mỗi người có mặt trong bối cảnh đêm đó và có lời kể riêng về những gì họ nghe thấy hoặc nhìn thấy. Các tài liệu ban đầu gồm hiện trường, lời khai, dữ liệu kỹ thuật và các hồ sơ liên quan trong nhà. Vụ án này đòi hỏi người điều tra phải đặc biệt cẩn trọng với lời khai dựa trên cảm giác. Âm thanh, thời gian, thói quen và ký ức đều có thể bị hiểu sai. Vì vậy, hồ sơ cần được đọc theo hướng đối chiếu chéo thay vì đi theo một câu chuyện duy nhất. Mục tiêu giai đoạn đầu là nắm rõ bối cảnh nhân vật, không gian phòng nhạc và các mốc thời gian đang được trình bày.",
      mission: "Xác định ai đã sát hại Minh Kha, cách thức gây án và vạch trần lời khai giả về tiếng đàn lúc 23:30.",
      location: "Biệt thự Thiên Cầm, Đà Lạt",
      timeLabel: "22:00 - 00:30, ngày 14/11/2026",
      hook: "Nếu nạn nhân đã chết trước 23:30, vậy ai hoặc thứ gì đã chơi bản nhạc cuối cùng?",
    },

    victim: {
      name: "Trần Minh Kha",
      age: 62,
      role: "Nhạc sĩ, nhà soạn nhạc nổi tiếng",
      bio: "Một người cầu toàn, kín tiếng và có nhiều mối quan hệ phức tạp. Ông vừa thay đổi di chúc sau khi phát hiện một người thân cận biển thủ tiền.",
      cause:
        "Ngộ độc một chất độc tác động lên hệ thần kinh, gây tử vong. Kết quả giám định xác định nạn nhân tử vong khoảng 22:50-23:05.",
      image: "/img/case6/Trần Minh Kha.png",
    },

    chapters: [
      {
        id: "c1",
        order: 1,
        title: "Căn phòng không lối thoát",
        objective: "Xác định hiện trường và thời điểm tử vong thực tế.",
        unlockNote: "Hồ sơ hiện trường đã được mở.",
        briefingLine: {
          speaker: "Thanh tra An",
          role: "Trưởng nhóm điều tra",
          text: "Đừng vội tin vào lời khai về tiếng đàn. Trước tiên, hãy xác định những gì thực sự xảy ra trong căn phòng này.",
        },
        fileBundles: [{ id: "b1", code: "C06-HS01", label: "Hồ sơ hiện trường", docIds: ["d1", "d1p1", "d1p2", "d2"] }],
        unlocks: {
          docIds: ["d1", "d1p1", "d1p2", "d2"],
          suspectIds: [],
          board: true,
          notebook: true,
          hints: true,
        },
        gate: {
          readDocIds: ["d1", "d1p1", "d1p2", "d2"],
          assessment: {
            id: "c1_a1",
            prompt: "Hãy đánh giá các nhận định sau dựa trên hồ sơ hiện trường.",
            items: [
              {
                id: "a1",
                statement: "Cửa phòng nhạc bị khóa từ phía bên trong khi cảnh sát đến.",
                correct: "true",
              },
              {
                id: "a2",
                statement: "Tiếng đàn lúc 23:30 chứng minh nạn nhân còn sống.",
                correct: "false",
              },
              {
                id: "a3",
                statement: "Thời điểm tử vong chắc chắn là sau 23:30.",
                correct: "false",
              },
            ],
          },
          task: {
            id: "c1_task_audit",
            type: "audit_stamps",
            stage: 1,
            speaker: "Thanh tra An",
            speakerRole: "Trưởng nhóm điều tra",
            title: "NHẬN ĐỊNH",
            subtitle: "Rà soát hiện trường phòng nhạc và báo cáo pháp y sơ bộ",
            hint: "Biên bản d1 chỉ ghi cửa khóa từ bên trong; báo cáo d2 ghi nguyên nhân sơ bộ là ngạt cơ học và chưa phát hiện chất độc trong mẫu ban đầu.",
            penalty: 10,
            options: [
              { id: "n1", label: "Cửa phòng nhạc khóa từ bên trong, cửa sổ đóng chặt." },
              { id: "n2", label: "Thời điểm tử vong ước tính 22:30–23:00." },
              { id: "n3", label: "Báo cáo pháp y sơ bộ xác định nạn nhân tử vong do ngộ độc." },
              { id: "n4", label: "Chính nạn nhân là người đã khóa cửa phòng từ bên trong." },
            ],
            answer: { n1: "proven", n2: "proven", n3: "refuted", n4: "unknown" },
          },
        },
      },
      {
        id: "c2",
        order: 2,
        title: "Bốn lời khai",
        objective: "Tìm ra những điểm bất thường trong lời khai của các nghi phạm.",
        unlockNote: "Danh sách nghi phạm và hồ sơ phỏng vấn đã được mở.",
        briefingLine: {
          speaker: "Thanh tra An",
          role: "Trưởng nhóm điều tra",
          text: "Bốn người đều có lý do để nói dối. Hãy tìm xem ai đang cố tạo ra một khoảng thời gian không tồn tại.",
        },
        transition: {
          timeLabel: "07:30 25/11/2025 · TƯ GIA TRẦN MINH KHA, TP. HUẾ",
          title: "PHÒNG KHÓA KHÔNG CÓ NGHĨA LÀ VÔ TỘI",
          narrative: "Hiện trường phòng nhạc cho thấy cửa khóa từ bên trong và không có dấu cạy phá. Nhưng pháp y sơ bộ chỉ xác định ngạt cơ học và khoảng tử vong 22:30–23:00, chưa đủ để khép vụ án là tự tử.",
          highlight: "Báo cáo pháp y sơ bộ chưa kết luận ngộ độc; nguyên nhân sơ bộ là ngạt cơ học.",
          nextLead: "Lấy lời khai bốn người có mặt quanh thời điểm xảy ra án để tìm mâu thuẫn về thời gian.",
          explain: "Chặng 1: D1 xác nhận cửa khóa trong, cửa sổ đóng chặt, không dấu cạy phá. D2 ước tính tử vong 22:30–23:00, nguyên nhân sơ bộ ngạt cơ học, chưa phát hiện chất độc trong mẫu ban đầu. Không có căn cứ để kết luận chính nạn nhân tự khóa cửa.",
          backgroundImage: "/img/case6/transition-c2.png",
        },
        fileBundles: [{ id: "b2", code: "C06-HS02", label: "Hồ sơ lời khai", docIds: ["d3", "d4", "d5", "d6"] }],
        unlocks: {
          docIds: ["d3", "d4", "d5", "d6"],
          suspectIds: ["s1", "s2", "s3", "s4"],
          board: true,
          notebook: true,
          hints: true,
        },
        gate: {
          readDocIds: ["d3", "d4", "d5", "d6"],
          assessment: {
            id: "c2_a1",
            prompt: "Đánh giá tính nhất quán trong lời khai.",
            items: [
              {
                id: "a1",
                statement: "Người giúp việc xác nhận nghe tiếng đàn lúc 23:30.",
                correct: "true",
              },
              {
                id: "a2",
                statement: "Con trai nạn nhân có bằng chứng ngoại phạm được xác nhận độc lập.",
                correct: "false",
              },
              {
                id: "a3",
                statement: "Người quản lý tài sản có liên quan đến việc thay đổi di chúc.",
                correct: "true",
              },
            ],
          },
          task: {
            id: "c2_task_testimony",
            type: "two_testimonies",
            stage: 2,
            speaker: "Thanh tra An",
            speakerRole: "Trưởng nhóm điều tra",
            title: "Hai lời khai nào xác nhận hai người đã rời tư gia trước 22:00?",
            subtitle: "Đối chiếu lời khai của học trò và em trai nạn nhân.",
            hint: "Tài liệu d4 ghi người khai rời đi khoảng 18:45; tài liệu d5 ghi người khai rời đi lúc 21:40 và không quay lại.",
            penalty: 10,
            badge: "LỜI KHAI",
            options: [
              { id: "t1", label: "Em đến học buổi chiều, khoảng 18:45 em về. Em không quay lại sau đó.", personId: "pham-quynh-anh", personName: "Phạm Quỳnh Anh", role: "Học trò" },
              { id: "t2", label: "Tôi đến gặp anh trai lúc 21:00 để hỏi chuyện tiền. Nói chuyện căng thẳng rồi tôi về lúc 21:40. Tôi không quay lại nhà anh sau đó.", personId: "tran-minh-duc", personName: "Trần Minh Đức", role: "Em trai nạn nhân" },
              { id: "t3", label: "Tối qua tôi ở phòng ngủ từ khoảng 22:00, có uống thuốc ngủ nhẹ.", personId: "le-ha-my", personName: "Lê Hà My", role: "Vợ nạn nhân" },
              { id: "t4", label: "Tôi dọn bếp đến khoảng 22:15 thì về phòng riêng.", personId: "vo-thi-hanh", personName: "Võ Thị Hạnh", role: "Người giúp việc" },
            ],
            answer: ["t1", "t2"],
          },
        },
      },
      {
        id: "c3",
        order: 3,
        title: "Bản nhạc bị đánh tráo",
        objective: "Liên kết các chứng cứ và xác định cơ chế tạo ra tiếng đàn giả.",
        unlockNote: "Phòng kỹ thuật và hồ sơ âm thanh đã được mở.",
        briefingLine: {
          speaker: "Thanh tra An",
          role: "Trưởng nhóm điều tra",
          text: "Có thứ gì đó không đúng với bản nhạc. Hãy kiểm tra thiết bị, bản ghi âm và những người có quyền tiếp cận phòng nhạc.",
        },
        transition: {
          timeLabel: "09:10 25/11/2025 · PHÒNG LỜI KHAI, TƯ GIA TRẦN MINH KHA",
          title: "TIẾNG ĐÀN VÀ NHỮNG LỜI KHAI LỆCH NHỊP",
          narrative: "Các lời khai xác nhận Quỳnh Anh và Đức rời tư gia trước 22:00. Người giúp việc nghe tiếng đàn nhưng không xác định được giờ. Alibi của Gia Bảo vẫn mới chỉ là lời khai tự đưa ra.",
          highlight: "Tiếng đàn lúc 23:30 chưa thể dùng để chứng minh nạn nhân còn sống nếu chưa kiểm tra nguồn phát.",
          nextLead: "Mở hồ sơ kỹ thuật âm thanh và hồ sơ tài chính/di chúc để kiểm tra cơ chế tạo alibi.",
          explain: "Chặng 2: D4 ghi Quỳnh Anh rời khoảng 18:45; D5 ghi Đức rời 21:40. D6 ghi người giúp việc nghe tiếng đàn nhưng không để ý mấy giờ. D3 là lời khai alibi của Gia Bảo nhưng chưa có xác nhận độc lập.",
          backgroundImage: "/img/case6/transition-c3.png",
        },
        fileBundles: [{ id: "b3", code: "C06-HS03", label: "Hồ sơ giám định", docIds: ["d7", "d8", "d9"] }],
        unlocks: {
          docIds: ["d7", "d8", "d9"],
          suspectIds: ["s1", "s2", "s3", "s4"],
          board: true,
          notebook: true,
          hints: true,
        },
        gate: {
          readDocIds: ["d7", "d8", "d9"],
          question: {"id":"c3_q1","prompt":"Tiếng đàn lúc 23:30 có ý nghĩa gì trong vụ án?","options":[{"id":"o0","label":"Chứng minh nạn nhân chắc chắn còn sống lúc 23:30"},{"id":"o1","label":"Có thể là âm thanh được hẹn phát tự động để tạo alibi"},{"id":"o2","label":"Do người giúp việc bật nhầm đàn"}],"correctOptionId":"o1"},
          task: {
            id: "c3_task_pair",
            type: "contradiction_pair",
            stage: 3,
            speaker: "Thanh tra An",
            speakerRole: "Trưởng nhóm điều tra",
            title: "Hai tài liệu kỹ thuật nào ghi khác nhau về thời điểm tạo bản ghi âm piano?",
            subtitle: "Đối chiếu báo cáo hệ thống âm thanh với kết quả phân tích âm thanh.",
            hint: "Một tài liệu ghi bản ghi âm được tạo ngày 24/11 lúc 17:20; tài liệu kia ghi 21:15 cùng ngày.",
            penalty: 10,
            badge: "HỒ SƠ KỸ THUẬT",
            options: [
              { id: "d7", label: "Báo cáo kiểm tra hệ thống âm thanh", docId: "d7", code: "C06-TL07" },
              { id: "d8", label: "Bản ghi âm piano", docId: "d8", code: "C06-TL08" },
              { id: "d9", label: "Hồ sơ tài chính và di chúc", docId: "d9", code: "C06-TL09" },
            ],
            answer: ["d7", "d8"],
          },
        },
      },
      {
        id: "c4",
        order: 4,
        title: "Bản nhạc cuối cùng",
        objective: "Tái dựng vụ án và đưa ra kết luận cuối cùng.",
        unlockNote: "Toàn bộ chứng cứ đã sẵn sàng để đối chiếu.",
        briefingLine: {
          speaker: "Thanh tra An",
          role: "Trưởng nhóm điều tra",
          text: "Chúng ta đã có đủ dữ kiện. Kẻ sát nhân không chỉ muốn giết Minh Kha, mà còn muốn mọi người tin rằng ông vẫn sống sau khi chết.",
        },
        transition: {
          timeLabel: "11:00 25/11/2025 · PHÒNG KỸ THUẬT, TƯ GIA TRẦN MINH KHA",
          title: "ÂM THANH BỊ HẸN GIỜ",
          narrative: "Hồ sơ kỹ thuật cho thấy tiếng đàn có thể là bản phát tự động. Đồng thời mốc tạo bản ghi âm giữa các tài liệu không đồng nhất, buộc phải đối chiếu kỹ trước khi tin vào alibi âm thanh.",
          highlight: "Bản ghi piano được hẹn phát 23:30 có thể tạo cảm giác nạn nhân còn sống.",
          nextLead: "Mở báo cáo truy vết cuối cùng để xác định ai có quyền truy cập và động cơ trực tiếp với kế hoạch này.",
          explain: "Chặng 3: D7 ghi có bản ghi âm piano hẹn phát 23:30 ngày 24/11 và bản ghi được tạo 17:20; D8 ghi bản ghi âm được tạo 21:15 và có dấu hiệu không phải người chơi trực tiếp. Dù còn khác nhau về mốc tạo file, cả hai đều cho thấy đây là âm thanh ghi sẵn/hẹn phát, không đủ chứng minh nạn nhân còn sống lúc 23:30.",
          backgroundImage: "/img/case6/transition-c4.png",
        },
        fileBundles: [{ id: "b4", code: "C06-HS04", label: "Hồ sơ kết luận", docIds: ["d10"] }],
        unlocks: {
          docIds: ["d10"],
          suspectIds: ["s1", "s2", "s3", "s4"],
          board: true,
          notebook: true,
          hints: true,
        },
        gate: {
          readDocIds: ["d10"],
          question: {"id":"c4_q1","prompt":"Ai có cả động cơ và liên hệ trực tiếp với kế hoạch tạo alibi?","options":[{"id":"o0","label":"Trần Gia Bảo"},{"id":"o1","label":"Nguyễn Thanh Mai"},{"id":"o2","label":"Lê Hoàng Yến"},{"id":"o3","label":"Phạm Thị Hường"}],"correctOptionId":"o1"},
          task: {
            id: "c4_task_mcq",
            type: "mcq",
            stage: 4,
            speaker: "Thanh tra An",
            speakerRole: "Trưởng nhóm điều tra",
            title: "Theo báo cáo truy vết cuối cùng, thiết bị phát âm thanh được cấu hình bằng tài khoản quản lý của ai?",
            subtitle: "Đọc kỹ báo cáo d10 về lịch hẹn phát và dấu vết truy cập thiết bị.",
            hint: "Dòng đầu của d10 ghi rõ thiết bị phát âm thanh được cấu hình bằng tài khoản quản lý của ai.",
            penalty: 10,
            options: [
            { id: "o1", label: "Tài khoản quản lý của Trần Gia Bảo." },
            { id: "o2", label: "Tài khoản của Phạm Thị Hường." },
            { id: "o0", label: "Tài khoản quản lý của Nguyễn Thanh Mai." },
            { id: "o3", label: "Tài khoản của Lê Hoàng Yến." }
          ],
          answer: "o0",
          },
        },
      },
    ],

    suspects: [
      {
        id: "s1",
        name: "Trần Gia Bảo",
        age: 34,
        role: "Con trai nạn nhân",
        avatar: "/img/case6/Trần Gia Bảo.png",
        bio: "Có quan hệ căng thẳng với cha vì tranh chấp tài sản.",
        alibi: "Khai rằng đang ở phòng khách gọi điện từ 22:30 đến 23:20.",
        motive: "Có thể mất quyền thừa kế sau khi di chúc thay đổi.",
        traits: ["Nóng nảy", "Nợ nần", "Tham vọng"],
      },
      {
        id: "s2",
        name: "Nguyễn Thanh Mai",
        age: 45,
        role: "Người quản lý tài sản",
        avatar: "/img/case6/Nguyễn Thanh Mai.png",
        bio: "Quản lý toàn bộ tài chính và giấy tờ của Minh Kha trong nhiều năm.",
        alibi: "Khai rằng ở phòng làm việc để xử lý hồ sơ.",
        motive: "Có nguy cơ bị phát hiện biển thủ tiền và mất quyền kiểm soát tài sản.",
        traits: ["Điềm tĩnh", "Thông minh", "Cẩn trọng"],
      },
      {
        id: "s3",
        name: "Lê Hoàng Yến",
        age: 29,
        role: "Học trò của nạn nhân",
        avatar: "/img/case6/Lê Hoàng Yến.png",
        bio: "Một nghệ sĩ piano trẻ từng được Minh Kha tài trợ học tập.",
        alibi: "Khai rằng ở phòng tập đàn riêng.",
        motive: "Bản nhạc mới của cô bị Minh Kha từ chối công bố.",
        traits: ["Nhạy cảm", "Tài năng", "Bốc đồng"],
      },
      {
        id: "s4",
        name: "Phạm Thị Hường",
        age: 51,
        role: "Người giúp việc",
        avatar: "/img/case6/Phạm Thị Hường.png",
        bio: "Làm việc tại biệt thự hơn 15 năm và là người phát hiện thi thể.",
        alibi: "Khai nghe thấy tiếng đàn lúc 23:30.",
        motive: "Có mâu thuẫn cá nhân chưa được làm rõ với nạn nhân.",
        traits: ["Kín tiếng", "Quan sát tốt", "Trung thành"],
      },
    ],

    documents: [
      {
        id: "d1",
        
        code: "C06-TL01",
        title: "Biên bản khám nghiệm hiện trường",
        type: "report",
        chapter: 1,
        description: "Tình trạng căn phòng khi cảnh sát tiếp cận.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nBIÊN BẢN KHÁM NGHIỆM HIỆN TRƯỜNG\nSố: CASE-006-HS (hư cấu)\nThời gian lập: 07:40 ngày 25/11/2025\nĐịa điểm: Phòng nhạc, tư gia Trần Minh Kha, TP. Huế\nCán bộ lập biên bản: Tổ hiện trường (hư cấu)\n\nNỘI DUNG GHI NHẬN:\nTrên bàn có một tách trà đã uống một nửa.\nCửa phòng nhạc khóa từ bên trong.\nNạn nhân: Trần Minh Kha (nam, 52 tuổi), được phát hiện ngồi bất động trước đàn piano.\nPhòng nhạc khóa từ bên trong. Cửa sổ đóng chặt.\nTrên đàn có bản nhạc viết tay dở dang. Một cốc trà đã nguội đặt cạnh đàn.\nKhông có dấu hiệu cạy phá.\n\nGHI CHÚ:\n- Tài liệu phục vụ công tác điều tra/giảng dạy (hư cấu).\n- Thông tin được giữ nguyên theo nội dung ghi nhận ban đầu.\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Biên bản lập tại phòng nhạc tư gia Trần Minh Kha, TP. Huế vào sáng 25/11/2025.\n- Hiện trạng “phòng nhạc khóa từ bên trong, cửa sổ đóng chặt, không có dấu hiệu cạy phá” được ghi nhận tại thời điểm khám nghiệm.\n- Các vật dụng trên đàn (bản nhạc viết tay dở dang, cốc trà đã nguội) được chụp ảnh hiện trạng trước khi thu giữ mẫu.\n- Tài liệu này là cơ sở đối chiếu với báo cáo pháp y, lời khai và báo cáo kiểm tra hệ thống âm thanh.",
        evidenceIds: ["e1", "e2"],
      },
            {
        id: "d1p1",
        title: "Ảnh hiện trường",
        type: "photo",
        chapter: 1,
        description: "",
        image: "/img/tieng-dan-luc-nua-dem/doc-d1.png",
        content: "-",
      },
      {
        id: "d1p2",
        title: "Ảnh hiện trường",
        type: "photo",
        chapter: 1,
        description: "",
        image: "/img/tieng-dan-luc-nua-dem/doc-d1b.png",
        content: "-",
      },
{
        id: "d2",
        image: "/img/tieng-dan-luc-nua-dem/doc-d2.png",
        code: "C06-TL02",
        title: "Báo cáo pháp y",
        type: "report",
        chapter: 1,
        description: "Kết quả xác định nguyên nhân và khoảng thời gian tử vong.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nBÁO CÁO PHÁP Y SƠ BỘ\nSố: CASE-006-HS (hư cấu)\nThời gian lập: 25/11/2025\nĐơn vị: Trung tâm pháp y (hư cấu)\n\nNỘI DUNG GHI NHẬN:\nThời gian tử vong ước tính từ 22:50 đến 23:05.\nNguyên nhân tử vong sơ bộ: ngạt cơ học.\nThời điểm tử vong ước tính: 22:30-23:00.\nKhông phát hiện chất độc trong mẫu ban đầu.\nVùng cổ có dấu phù hợp bị tác động lực từ phía sau.\n\nGHI CHÚ:\n- Tài liệu phục vụ công tác điều tra/giảng dạy (hư cấu).\n- Thông tin được giữ nguyên theo nội dung ghi nhận ban đầu.\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Báo cáo pháp y sơ bộ được lập dựa trên khám nghiệm ban đầu và mẫu thu tại hiện trường.\n- Mốc tử vong ước tính 22:30-23:00 là dữ liệu pháp y sơ bộ, cần đối chiếu với lời khai và dữ liệu kỹ thuật trong nhà.\n- Kết quả “không phát hiện chất độc trong mẫu ban đầu” thuộc phạm vi xét nghiệm bước đầu.\n- Ghi nhận dấu ở vùng cổ được dùng để định hướng giám định bổ sung, không phải kết luận cuối cùng về diễn biến sự việc.",
        evidenceIds: ["e3"],
      },
      {
        id: "d3",
        code: "C06-TL03",
        declarantId: "s1",
        title: "Lời khai Trần Gia Bảo",
        type: "statement",
        chapter: 2,
        description: "Lời khai của con trai nạn nhân.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI / TƯỜNG TRÌNH\nSố: CASE-006-LK (hư cấu)\nLời khai Lê Hà My\nThời gian: 25/11/2025\nĐịa điểm: Tư gia Trần Minh Kha, TP. Huế (hư cấu)\nNgười khai: Lê Hà My (vợ nạn nhân)\nCán bộ ghi lời khai: Điều tra viên (hư cấu)\n\nI. Thông tin người khai\n- Họ tên: Lê Hà My.\n- Mối quan hệ với nạn nhân: vợ của Trần Minh Kha.\n\nII. Nội dung trình bày\nTối qua tôi ở phòng ngủ từ khoảng 22:00, có uống thuốc ngủ nhẹ.\nKhoảng 23:30 tôi nghe tiếng đàn piano rất rõ từ phòng nhạc.\nSáng ra thấy cửa khóa nên gọi thợ mở khóa.\n\nIII. Ghi nhận bổ sung\n- Người khai xác nhận khoảng thời gian nghỉ ngơi tại phòng ngủ từ khoảng 22:00.\n- Thông tin về tiếng đàn lúc 23:30 là lời kể theo cảm nhận của người khai, cần đối chiếu với các tài liệu kỹ thuật liên quan.\n\n\nHỏi: Sau khi nghe tiếng đàn khoảng 23:30, chị có ra khỏi phòng ngủ để kiểm tra không?\nĐáp: Tôi không ra kiểm tra ngay lúc đó.\n\nHỏi: Sáng hôm sau chị phát hiện cửa phòng nhạc khóa trong hoàn cảnh nào?\nĐáp: Sáng ra tôi thấy cửa khóa nên gọi thợ mở khóa, như tôi đã trình bày.\n\nHỏi: Chị có muốn bổ sung hay chỉnh sửa điểm nào trong lời khai này không?\nĐáp: Không. Tôi đã nói đúng những gì tôi nhớ.\n\nNgười khai xác nhận lời khai đúng sự thật và đã nghe đọc lại biên bản (hư cấu).\nTôi có gọi điện cho một người bạn nhưng cuộc gọi không kéo dài như cảnh sát nghĩ.",
        evidenceIds: ["e4"],
      },
      {
        id: "d4",
        code: "C06-TL04",
        declarantId: "s2",
        title: "Lời khai Nguyễn Thanh Mai",
        type: "statement",
        chapter: 2,
        description: "Lời khai của quản lý tài sản.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI / TƯỜNG TRÌNH\nSố: CASE-006-LK (hư cấu)\nLời khai Phạm Quỳnh Anh\nThời gian: 25/11/2025\nĐịa điểm: Cơ quan điều tra (hư cấu)\nNgười khai: Phạm Quỳnh Anh (học trò)\nCán bộ ghi lời khai: Điều tra viên (hư cấu)\n\nI. Thông tin người khai\n- Họ tên: Phạm Quỳnh Anh.\n- Mối quan hệ với nạn nhân: học trò của Trần Minh Kha.\n\nII. Nội dung trình bày\nEm đến học buổi chiều, khoảng 18:45 em về.\nEm không quay lại sau đó.\nTối qua em ở nhà soạn bài, có bài đăng lúc 21:00.\n\nIII. Ghi nhận bổ sung\n- Người khai cung cấp mốc rời đi khoảng 18:45 và cho biết không quay lại sau đó.\n- Thông tin “bài đăng lúc 21:00” là dữ liệu người khai tự cung cấp để đối chiếu với tài liệu liên quan.\n\n\nHỏi: Sau khi rời lúc 18:45, em có liên lạc với ai về việc buổi học không?\nĐáp: Tôi chỉ nhớ các nội dung như đã trình bày; không có việc tôi quay lại sau đó.\n\nHỏi: Em có thể cung cấp thông tin về bài đăng lúc 21:00 để đối chiếu không?\nĐáp: Có, tôi có thể cung cấp thông tin bài đăng để cơ quan điều tra đối chiếu.\n\nHỏi: Em có muốn bổ sung hay chỉnh sửa điểm nào trong lời khai này không?\nĐáp: Không. Em khai đúng sự thật.\n\nNgười khai xác nhận lời khai đúng sự thật và đã nghe đọc lại biên bản (hư cấu).\nÔng Kha có yêu cầu tôi chuẩn bị một số giấy tờ liên quan đến di chúc mới.",
        evidenceIds: ["e5"],
      },
      {
        id: "d5",
        code: "C06-TL05",
        declarantId: "s3",
        title: "Lời khai Lê Hoàng Yến",
        type: "statement",
        chapter: 2,
        description: "Lời khai của học trò.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI / TƯỜNG TRÌNH\nSố: CASE-006-LK (hư cấu)\nLời khai Trần Minh Đức\nThời gian: 25/11/2025\nĐịa điểm: Cơ quan điều tra (hư cấu)\nNgười khai: Trần Minh Đức (em trai nạn nhân)\nCán bộ ghi lời khai: Điều tra viên (hư cấu)\n\nI. Thông tin người khai\n- Họ tên: Trần Minh Đức.\n- Mối quan hệ với nạn nhân: em trai của Trần Minh Kha.\n\nII. Nội dung trình bày\nTôi đến gặp anh trai lúc 21:00 để hỏi chuyện tiền.\nNói chuyện căng thẳng rồi tôi về lúc 21:40.\nTôi không quay lại nhà anh sau đó.\n\nIII. Ghi nhận bổ sung\n- Lời khai cung cấp mốc có mặt tại tư gia từ khoảng 21:00 đến 21:40.\n- Người khai thừa nhận cuộc trao đổi có căng thẳng liên quan chuyện tiền, và khẳng định không quay lại sau 21:40.\n- Mốc thời gian cần được đối chiếu với lời khai các nhân sự khác trong nhà và tài liệu hiện trường.\n\n\nHỏi: Khi rời đi lúc 21:40, anh có gặp ai khác trong khu vực nhà không?\nĐáp: Tôi không chú ý gặp ai khác; tôi rời đi như đã trình bày.\n\nHỏi: Sau 21:40 anh có liên lạc lại với anh trai mình không?\nĐáp: Tôi không quay lại nhà anh sau đó.\n\nHỏi: Anh có muốn bổ sung hay chỉnh sửa điểm nào trong lời khai này không?\nĐáp: Không. Tôi đã khai đúng sự thật.\n\nNgười khai xác nhận lời khai đúng sự thật và đã nghe đọc lại biên bản (hư cấu).\nĐó là bản Sonata số 14, đoạn kết mà thầy Kha thường chơi.",
        evidenceIds: ["e6"],
      },
      {
        id: "d6",
        code: "C06-TL06",
        declarantId: "s4",
        title: "Lời khai Phạm Thị Hường",
        type: "statement",
        chapter: 2,
        description: "Lời khai của người giúp việc.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI / TƯỜNG TRÌNH\nSố: CASE-006-LK (hư cấu)\nLời khai Võ Thị Hạnh\nThời gian: 25/11/2025\nĐịa điểm: Tư gia Trần Minh Kha, TP. Huế (hư cấu)\nNgười khai: Võ Thị Hạnh (người giúp việc)\nCán bộ ghi lời khai: Điều tra viên (hư cấu)\n\nI. Thông tin người khai\n- Họ tên: Võ Thị Hạnh.\n- Vai trò: người giúp việc tại tư gia Trần Minh Kha.\n\nII. Nội dung trình bày\nTôi dọn bếp đến khoảng 22:15 thì về phòng riêng.\nĐêm qua tôi nghe tiếng đàn, nhưng không để ý mấy giờ.\nSáng nay tôi thấy cửa phòng nhạc vẫn khóa.\n\nIII. Ghi nhận bổ sung\n- Người khai xác nhận kết thúc việc dọn bếp và về phòng riêng khoảng 22:15.\n- Thông tin về “tiếng đàn” là cảm nhận của người khai, không có mốc giờ cụ thể.\n- Ghi nhận “cửa phòng nhạc vẫn khóa” buổi sáng được đối chiếu với tình trạng hiện trường khi phát hiện.\n\n\nHỏi: Trong lúc dọn bếp đến 22:15, chị có thấy ai ra vào khu vực phòng nhạc không?\nĐáp: Tôi không để ý thấy ai ra vào phòng nhạc.\n\nHỏi: Khi nghe tiếng đàn, chị có thể xác định rõ thời điểm không?\nĐáp: Tôi không để ý mấy giờ.\n\nHỏi: Chị có muốn bổ sung hay chỉnh sửa điểm nào trong lời khai này không?\nĐáp: Không. Tôi đã trình bày đúng như tôi nhớ.\n\nNgười khai xác nhận lời khai đúng sự thật và đã nghe đọc lại biên bản (hư cấu).\nKhoảng 23:30, tôi nghe thấy tiếng đàn piano vang lên.",
        evidenceIds: ["e7"],
      },
      {
        id: "d7",
        code: "C06-TL07",
        title: "Báo cáo kiểm tra hệ thống âm thanh",
        type: "report",
        chapter: 3,
        description: "Kết quả kiểm tra thiết bị phát nhạc.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nBÁO CÁO KIỂM TRA HỆ THỐNG ÂM THANH\nSố: CASE-006-HS (hư cấu)\nThời gian kiểm tra: 25/11/2025\nĐơn vị: Kỹ thuật hình sự (hư cấu)\n\nNỘI DUNG GHI NHẬN:\nMột thiết bị phát âm thanh tự động được lắp dưới chân đàn piano.\nPhòng nhạc có đàn piano điện và hệ thống loa bluetooth.\nLoa có lịch hẹn phát nhạc tự động.\nPhát hiện một bản ghi âm piano được đặt hẹn phát lúc 23:30 tối 24/11.\nBản ghi âm được tạo ngày 24/11 lúc 17:20.\n\nGHI CHÚ:\n- Tài liệu phục vụ công tác điều tra/giảng dạy (hư cấu).\n- Thông tin được giữ nguyên theo nội dung ghi nhận ban đầu.\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Báo cáo kiểm tra tập trung vào đàn piano điện, loa bluetooth và dữ liệu hẹn giờ phát nhạc trong phòng nhạc.\n- Việc phát hiện bản ghi âm piano được đặt hẹn phát lúc 23:30 tối 24/11 cần đối chiếu với lời khai về “tiếng đàn”.\n- Mốc tạo bản ghi âm 24/11 lúc 17:20 là dữ liệu kỹ thuật từ thiết bị/hệ thống liên quan.\n- Tài liệu này hỗ trợ phân biệt âm thanh nghe được với thời điểm sự kiện thực tế, cần đọc cùng các chứng cứ khác.",
        evidenceIds: ["e8"],
      },
      {
        id: "d8",
        code: "C06-TL08",
        title: "Bản ghi âm piano",
        type: "transcript",
        chapter: 3,
        description: "Phân tích bản nhạc được phát lúc 23:30.",
        content: `KẾT QUẢ PHÂN TÍCH ÂM THANH

Bản nhạc phát lúc 23:30 là bản ghi âm được thu trước đó.

Trong đoạn kết có tiếng ho nhẹ và tiếng ghế dịch chuyển.

Bản ghi âm được tạo vào 21:15 cùng ngày.

Âm thanh không có biến đổi tự nhiên của người chơi đàn trực tiếp.`,
        evidenceIds: ["e9"],
      },
      {
        id: "d9",
        code: "C06-TL09",
        title: "Hồ sơ tài chính và di chúc",
        type: "report",
        chapter: 3,
        description: "Tài liệu liên quan đến việc thay đổi quyền thừa kế.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nHỒ SƠ TÀI CHÍNH VÀ DI CHÚC\nSố: CASE-006-HS (hư cấu)\nNguồn: Hồ sơ do luật sư/tư gia cung cấp (hư cấu)\nThời gian tổng hợp: 25/11/2025\n\nNỘI DUNG GHI NHẬN:\nNgười bị loại khỏi quyền quản lý tài sản là Nguyễn Thanh Mai.\nNạn nhân có kế hoạch công bố di chúc mới ngày 25/11.\nBản dự thảo di chúc để lại phần lớn tài sản cho học trò Phạm Quỳnh Anh.\nGia Bảo đang vay nợ lớn và đã xin tiền nạn nhân nhiều lần.\n\nGHI CHÚ:\n- Tài liệu phục vụ công tác điều tra/giảng dạy (hư cấu).\n- Thông tin được giữ nguyên theo nội dung ghi nhận ban đầu.\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Hồ sơ tài chính và di chúc được tổng hợp từ tài liệu do luật sư/tư gia cung cấp trong quá trình điều tra.\n- Các thông tin về dự thảo di chúc và tình hình tài chính được ghi nhận để làm rõ bối cảnh quan hệ và động cơ có thể có.\n- Nội dung này là tài liệu bối cảnh; cần đối chiếu với dữ liệu hiện trường, kỹ thuật và lời khai trước khi đánh giá.\n- Bản gốc/ảnh chụp tài liệu được lưu trong phụ lục hồ sơ vụ án.",
        evidenceIds: ["e10"],
      },
      {
        id: "d10",
        code: "C06-TL10",
        title: "Báo cáo truy vết cuối cùng",
        type: "report",
        chapter: 4,
        description: "Kết quả đối chiếu thiết bị và vật chứng.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nBÁO CÁO TRUY VẾT CUỐI CÙNG\nSố: CASE-006-HS (hư cấu)\nThời gian lập: 26/11/2025\nĐơn vị: Tổ điều tra tổng hợp (hư cấu)\n\nNỘI DUNG GHI NHẬN:\nThiết bị phát âm thanh được cấu hình bằng tài khoản quản lý của Thanh Mai.\nDấu vân tay trên bàn phím hẹn giờ loa có dấu của Gia Bảo.\nThiết bị ghi âm trong phòng thu lưu file piano do Gia Bảo tạo chiều 24/11.\nCamera cổng xác nhận Gia Bảo quay lại lúc 22:50 và rời đi lúc 23:10.\nKhông có ghi nhận người khác vào phòng nhạc sau 22:15.\n\nGHI CHÚ:\n- Tài liệu phục vụ công tác điều tra/giảng dạy (hư cấu).\n- Thông tin được giữ nguyên theo nội dung ghi nhận ban đầu.\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Báo cáo truy vết cuối cùng tổng hợp dữ liệu từ thiết bị âm thanh, thiết bị ghi âm, và camera cổng.\n- Các mốc 22:50 (vào) và 23:10 (rời) cần được đối chiếu với mốc pháp y và lịch hẹn phát nhạc.\n- Dấu vân tay và lịch sử tạo file là dữ liệu kỹ thuật cần được đánh giá cùng bối cảnh tiếp cận thiết bị.\n- Báo cáo này là tài liệu tổng hợp phục vụ điều tra, không thay cho biên bản thu giữ và kết luận giám định chính thức.",
        evidenceIds: ["e11"],
      },
      {
        id: "d11",
        code: "C06-TL11",
        title: "Đơn tiếp nhận tin báo",
        type: "report",
        chapter: 1,
        description: "Ghi nhận tiếp nhận tin báo phát hiện sự việc tại tư gia (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nPHIẾU TIẾP NHẬN TIN BÁO\nSố: 06/TN (hư cấu)\nThời gian tiếp nhận: 07:05 ngày 25/11/2025\nCán bộ tiếp nhận: Trực ban (hư cấu)\n\nI. Nguồn tin báo\n- Tin báo từ gia đình ông Trần Minh Kha tại tư gia ở TP. Huế.\n\nII. Nội dung tin báo\n- Sáng 25/11, phát hiện cửa phòng nhạc khóa.\n- Gia đình gọi thợ mở khóa; sau khi mở cửa phát hiện ông Trần Minh Kha bất động trong phòng nhạc và báo cơ quan chức năng.\n\nIII. Xử lý ban đầu\n- Điều phối tổ công tác đến hiện trường.\n- Yêu cầu giữ nguyên hiện trạng phòng nhạc, hạn chế người ra vào cho đến khi khám nghiệm.",
        evidenceIds: [],
      },
      {
        id: "d12",
        code: "C06-TL12",
        title: "Sơ đồ hiện trường phòng nhạc",
        type: "map",
        chapter: 2,
        description: "Sơ đồ bố trí phòng nhạc và vị trí vật dụng (hư cấu).",
        content:
          "SƠ ĐỒ HIỆN TRƯỜNG PHÒNG NHẠC (HƯ CẤU)\nVụ: Tiếng đàn lúc nửa đêm (CASE-006)\nĐịa điểm: Phòng nhạc, tư gia Trần Minh Kha, TP. Huế\nNgười lập sơ đồ: Tổ hiện trường (hư cấu)\n\nBỐ TRÍ TỔNG QUÁT (mô tả chữ):\n- Cửa phòng nhạc: mở vào trong, có khóa từ bên trong (vị trí cạnh hành lang).\n- Khu đàn piano điện: đặt sát tường trong phòng; trên đàn có bản nhạc viết tay dở dang.\n- Khu ghế ngồi/nạn nhân: phía trước đàn piano.\n- Cửa sổ: đóng chặt, chốt bên trong.\n- Bàn/kệ nhỏ: có cốc trà đã nguội đặt cạnh đàn (theo biên bản hiện trường).\n- Khu thiết bị âm thanh: loa bluetooth trong phòng (vị trí phục vụ kiểm tra kỹ thuật).\n\nGhi chú:\n- Sơ đồ mô tả tương đối để hỗ trợ đọc hồ sơ, không thay cho bản vẽ kỹ thuật đo đạc.\n- Vị trí vật dụng dựa trên ảnh hiện trạng và biên bản khám nghiệm.",
        evidenceIds: [],
      },
      {
        id: "d13",
        code: "C06-TL13",
        title: "Biên bản khám nghiệm tử thi chi tiết",
        type: "report",
        chapter: 2,
        description: "Khám nghiệm tử thi chi tiết, phù hợp báo cáo pháp y sơ bộ (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nTRUNG TÂM PHÁP Y\nBIÊN BẢN KHÁM NGHIỆM TỬ THI CHI TIẾT\nSố: 06/PKTT (hư cấu)\nThời gian lập: 26/11/2025\nNạn nhân: Trần Minh Kha (nam, 52 tuổi)\n\nI. Căn cứ\n- Biên bản khám nghiệm hiện trường phòng nhạc tư gia (25/11/2025).\n- Báo cáo pháp y sơ bộ (CASE-006).\n\nII. Khám ngoài và ghi nhận\n- Dấu phù hợp bị tác động lực từ phía sau vùng cổ (phù hợp ghi nhận sơ bộ).\n- Không phát hiện chất độc trong mẫu ban đầu (theo kết quả sơ bộ).\n- Thu mẫu bổ sung phục vụ xét nghiệm chuyên sâu.\n\nIII. Kết luận bước đầu\n- Nguyên nhân tử vong sơ bộ: ngạt cơ học.\n- Thời điểm tử vong ước tính: 22:30-23:00 ngày 24/11/2025.\n\nIV. Ghi chú\n- Cần đối chiếu với lời khai, dữ liệu âm thanh và truy vết kỹ thuật trong hồ sơ.\n- Kết luận cuối cùng theo xét nghiệm chính thức (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d14",
        code: "C06-TL14",
        title: "Biên bản lời khai bổ sung / đối chất ngắn",
        type: "statement",
        chapter: 2,
        description: "Đối chiếu lời khai về tiếng đàn và dữ liệu kỹ thuật (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN LỜI KHAI BỔ SUNG / ĐỐI CHẤT NGẮN\nSố: 06/BS-DC (hư cấu)\nThời gian: 26/11/2025\nNgười tham gia: Lê Hà My (vợ nạn nhân), Võ Thị Hạnh (người giúp việc); Điều tra viên (hư cấu)\n\nHỏi (Hà My): Chị xác nhận nghe tiếng đàn piano rất rõ khoảng 23:30 từ phòng nhạc?\nĐáp (Hà My): Đúng. Khoảng 23:30 tôi nghe tiếng đàn piano rất rõ từ phòng nhạc.\n\nHỏi (Hạnh): Chị có nghe tiếng đàn trong đêm đó không?\nĐáp (Hạnh): Tôi nghe tiếng đàn, nhưng không để ý mấy giờ.\n\nHỏi: Hồ sơ kỹ thuật ghi nhận có bản ghi âm piano được đặt hẹn phát lúc 23:30 tối 24/11. Các bên có biết việc hẹn giờ phát nhạc này không?\nĐáp (Hà My): Tôi không biết việc hẹn giờ phát.\nĐáp (Hạnh): Tôi không biết.\n\nHỏi: Các bên có muốn bổ sung hay chỉnh sửa điểm nào không?\nĐáp: Không.\n\nBiên bản được đọc lại cho những người liên quan nghe, xác nhận và ký tên (hư cấu).",
        evidenceIds: [],
      },
    ],

    evidence: [
      {
        id: "e1",
        label: "Căn phòng khóa kín",
        description: "Cửa khóa từ bên trong nhưng chưa chứng minh nạn nhân tự khóa cửa.",
        icon: "lock",
        sourceDocId: "d1",
        chapter: 1,
        pointValue: 10,
        critical: false,
        sourceExcerpt: "Cửa phòng nhạc khóa từ bên trong.",
      },
      {
        id: "e2",
        label: "Tách trà",
        description: "Tách trà có dấu vết chất độc.",
        icon: "coffee",
        sourceDocId: "d1",
        chapter: 1,
        pointValue: 15,
        critical: true,
        sourceExcerpt: "Trên bàn có một tách trà đã uống một nửa.",
      },
      {
        id: "e3",
        label: "Thời điểm tử vong",
        description: "Nạn nhân chết trước tiếng đàn được nghe lúc 23:30.",
        icon: "clock",
        sourceDocId: "d2",
        chapter: 1,
        pointValue: 20,
        critical: true,
        sourceExcerpt: "Thời gian tử vong ước tính từ 22:50 đến 23:05.",
      },
      {
        id: "e4",
        label: "Alibi không hoàn chỉnh",
        description: "Gia Bảo thừa nhận cuộc gọi không kéo dài như suy nghĩ ban đầu.",
        icon: "phone",
        sourceDocId: "d3",
        chapter: 2,
        pointValue: 10,
        critical: false,
        sourceExcerpt: "Tôi có gọi điện cho một người bạn nhưng cuộc gọi không kéo dài như cảnh sát nghĩ.",
      },
      {
        id: "e5",
        label: "Di chúc mới",
        description: "Thanh Mai có liên quan trực tiếp đến thay đổi di chúc.",
        icon: "file",
        sourceDocId: "d4",
        chapter: 2,
        pointValue: 10,
        critical: true,
        sourceExcerpt: "Ông Kha có yêu cầu tôi chuẩn bị một số giấy tờ liên quan đến di chúc mới.",
      },
      {
        id: "e6",
        label: "Bản Sonata",
        description: "Hoàng Yến nhận diện chính xác bản nhạc được phát.",
        icon: "music",
        sourceDocId: "d5",
        chapter: 2,
        pointValue: 5,
        critical: false,
        sourceExcerpt: "Đó là bản Sonata số 14, đoạn kết mà thầy Kha thường chơi.",
      },
      {
        id: "e7",
        label: "Lời khai người giúp việc",
        description: "Lời khai tạo ra mốc thời gian giả.",
        icon: "file",
        sourceDocId: "d6",
        chapter: 2,
        pointValue: 10,
        critical: false,
        sourceExcerpt: "Khoảng 23:30, tôi nghe thấy tiếng đàn piano vang lên.",
      },
      {
        id: "e8",
        label: "Thiết bị phát tự động",
        description: "Có thiết bị phát nhạc được cài lịch.",
        icon: "audio",
        sourceDocId: "d7",
        chapter: 3,
        pointValue: 20,
        critical: true,
        sourceExcerpt: "Một thiết bị phát âm thanh tự động được lắp dưới chân đàn piano.",
      },
      {
        id: "e9",
        label: "Bản ghi âm giả",
        description: "Tiếng đàn lúc 23:30 không phải biểu diễn trực tiếp.",
        icon: "music",
        sourceDocId: "d8",
        chapter: 3,
        pointValue: 15,
        critical: true,
        sourceExcerpt: "Bản nhạc phát lúc 23:30 là bản ghi âm được thu trước đó.",
      },
      {
        id: "e10",
        label: "Động cơ biển thủ",
        description: "Thanh Mai có nguy cơ bị phát hiện biển thủ và mất quyền quản lý.",
        icon: "file",
        sourceDocId: "d9",
        chapter: 3,
        pointValue: 15,
        critical: true,
        sourceExcerpt: "Người bị loại khỏi quyền quản lý tài sản là Nguyễn Thanh Mai.",
      },
      {
        id: "e11",
        label: "Truy vết thiết bị",
        description: "Liên kết Thanh Mai với thiết bị tạo alibi giả.",
        icon: "fingerprint",
        sourceDocId: "d10",
        chapter: 4,
        pointValue: 20,
        critical: true,
        sourceExcerpt: "Thiết bị phát âm thanh được cấu hình bằng tài khoản quản lý của Thanh Mai.",
      },
    ],

    dialogues: {
      s1: {
        suspectId: "s1",
        intro: "Gia Bảo tỏ vẻ bực bội: 'Cha tôi và tôi cãi nhau, nhưng chuyện đó không có nghĩa tôi giết ông.'",
        options: [
          {
            id: "s1q1",
            label: "Cuộc gọi tối đó kéo dài bao lâu?",
            response: "Chỉ vài phút. Tôi không nhớ chính xác, sau đó tôi ở phòng khách.",
            revealNote: "Alibi của Gia Bảo không được xác nhận trọn vẹn.",
          },
          {
            id: "s1q2",
            label: "Anh biết gì về di chúc mới?",
            response: "Tôi biết cha định sửa di chúc, nhưng không biết ai sẽ mất quyền quản lý.",
            revealNote: "Gia Bảo có thể mất quyền thừa kế nhưng chưa gắn với thiết bị phát nhạc.",
          },
        ],
      },
      s2: {
        suspectId: "s2",
        intro: "Thanh Mai bình tĩnh: 'Tôi chỉ làm theo yêu cầu giấy tờ của ông Kha.'",
        options: [
          {
            id: "s2q1",
            label: "Bà đã chuẩn bị di chúc mới?",
            response:
              "Đúng. Ông Kha yêu cầu tôi chuẩn bị hồ sơ, nhưng tôi không nghĩ ông ấy định tước quyền quản lý của tôi.",
            revealNote: "Thanh Mai biết rõ việc sửa di chúc và có động cơ tài chính.",
          },
          {
            id: "s2q2",
            label: "Ai có quyền cấu hình thiết bị âm thanh?",
            response: "Ông Kha, tôi và Hoàng Yến đều từng được cấp quyền. Tôi không nhớ lần cuối ai sử dụng.",
            revealNote: "Thanh Mai thừa nhận có quyền truy cập thiết bị.",
          },
        ],
      },
      s3: {
        suspectId: "s3",
        intro: "Hoàng Yến nói: 'Em nhận ra bản Sonata ngay, nhưng em không chơi nó tối đó.'",
        options: [
          {
            id: "s3q1",
            label: "Cô nghe tiếng đàn lúc nào?",
            response: "Khoảng 23:30. Âm thanh giống hệt cách thầy Kha thường chơi.",
            revealNote: "Lời khai xác nhận mốc âm thanh nhưng không chứng minh nạn nhân còn sống.",
          },
          {
            id: "s3q2",
            label: "Cô có quyền truy cập hệ thống?",
            response: "Em từng được hướng dẫn dùng bảng điều khiển, nhưng không sử dụng tối đó.",
            revealNote: "Hoàng Yến cũng có khả năng tiếp cận hệ thống, tạo hướng nghi vấn phụ.",
          },
        ],
      },
      s4: {
        suspectId: "s4",
        intro: "Bà Hường lo lắng: 'Tôi chỉ mang trà và làm việc nhà như mọi hôm.'",
        options: [
          {
            id: "s4q1",
            label: "Bà mang trà vào lúc nào?",
            response: "Khoảng 22:20. Ông Kha còn tỉnh và ngồi cạnh bàn.",
            revealNote: "Xác nhận thời điểm nạn nhân tiếp xúc với tách trà.",
          },
          {
            id: "s4q2",
            label: "Vì sao bà không vào khi nghe tiếng đàn?",
            response: "Tôi nghĩ ông chủ đang tập, nên không muốn làm phiền.",
            revealNote: "Lời khai về tiếng đàn là căn cứ khiến mọi người hiểu sai thời điểm tử vong.",
          },
        ],
      },
    },

    board_rules: [
      {
        id: "r1",
        a: "e2",
        b: "e3",
        explanation: "Tách trà chứa độc chất và nạn nhân tử vong trong khoảng thời gian phù hợp với việc uống trà.",
        unlockNote: "Nguyên nhân tử vong có thể liên quan đến tách trà.",
        points: 15,
      },
      {
        id: "r2",
        a: "e8",
        b: "e9",
        explanation: "Thiết bị phát tự động và bản ghi âm chứng minh tiếng đàn lúc 23:30 đã được chuẩn bị trước.",
        unlockNote: "Tiếng đàn lúc nửa đêm là một alibi giả.",
        points: 20,
      },
      {
        id: "r3",
        a: "e5",
        b: "e10",
        explanation: "Thanh Mai có nguy cơ mất quyền quản lý và bị phát hiện khoản tiền biển thủ.",
        unlockNote: "Động cơ của Thanh Mai được xác lập.",
        points: 20,
      },
      {
        id: "r4",
        a: "e10",
        b: "e11",
        explanation:
          "Động cơ tài chính kết hợp với dấu vết cấu hình thiết bị cho thấy Thanh Mai vừa có lý do vừa có liên hệ trực tiếp với kế hoạch tạo alibi.",
        unlockNote: "Có đủ cơ sở xác định nghi phạm chính.",
        points: 25,
      },
    ],

    timeline: [
      {
        id: "t1",
        label: "Minh Kha yêu cầu chuẩn bị di chúc mới",
        time: "21:00",
        order: 1,
        detail: "Nạn nhân bắt đầu thay đổi quyền quản lý tài sản.",
      },
      {
        id: "t2",
        label: "Thiết bị phát âm thanh được cài lịch",
        time: "21:40",
        order: 2,
        detail: "Lịch phát bản Sonata được thiết lập.",
      },
      {
        id: "t3",
        label: "Người giúp việc mang trà vào phòng",
        time: "22:20",
        order: 3,
        detail: "Nạn nhân uống trà có chứa chất độc.",
      },
      {
        id: "t4",
        label: "Thanh Mai rời phòng hồ sơ",
        time: "22:30",
        order: 4,
        detail: "Camera ghi nhận sự di chuyển bất thường.",
      },
      {
        id: "t5",
        label: "Minh Kha tử vong",
        time: "22:50",
        order: 5,
        detail: "Thời gian tử vong được pháp y xác định.",
      },
      {
        id: "t6",
        label: "Bản nhạc được phát tự động",
        time: "23:30",
        order: 6,
        detail: "Âm thanh được phát để tạo alibi giả.",
      },
      {
        id: "t7",
        label: "Thi thể được phát hiện",
        time: "23:55",
        order: 7,
        detail: "Người giúp việc phát hiện nạn nhân.",
      },
    ],

    hints: [
      {
        id: "h1",
        level: 1,
        text: "Đừng coi tiếng đàn là bằng chứng về sự sống. Hãy kiểm tra thời điểm tử vong.",
        cost: 10,
        chapter: 1,
      },
      {
        id: "h2",
        level: 2,
        text: "Một thiết bị có thể phát lại âm thanh mà không cần người chơi đàn.",
        cost: 15,
        chapter: 3,
      },
      {
        id: "h3",
        level: 3,
        text: "Hãy đối chiếu người bị ảnh hưởng bởi di chúc mới với tài khoản cấu hình thiết bị âm thanh.",
        cost: 20,
        chapter: 4,
      },
    ],

    verdict_rules: {
      culpritId: "s2",
      motiveKeywords: ["biển thủ", "tiền", "di chúc", "tài sản", "quyền quản lý"],
      methodKeywords: ["đầu độc", "chất độc", "trà", "tách trà"],
      requiredEvidenceIds: ["e2", "e3", "e8", "e10", "e11"],
      minEvidenceToPass: 3,
      acceptedCulpritIds: ["s2"],
    },

    solution: {
      culpritId: "s2",
      culpritName: "Nguyễn Thanh Mai",
      motive:
        "Thanh Mai đã biển thủ tiền trong thời gian dài. Khi Minh Kha phát hiện và chuẩn bị loại bà khỏi quyền quản lý tài sản, bà quyết định sát hại ông để che giấu hành vi của mình.",
      method:
        "Thanh Mai lợi dụng việc tiếp cận phòng nhạc và tách trà của nạn nhân để đưa chất độc vào đồ uống. Sau đó bà cài lịch phát bản ghi âm piano lúc 23:30 nhằm khiến mọi người tin rằng Minh Kha vẫn còn sống.",
      summary:
        "Minh Kha tử vong trước 23:05, nhưng bản nhạc được phát tự động lúc 23:30. Tiếng đàn không phải bằng chứng ngoại phạm mà chính là một phần trong kế hoạch che giấu thời điểm tử vong. Thanh Mai có động cơ tài chính, quyền tiếp cận thiết bị và dấu vết cấu hình lịch phát âm thanh.",
      keyContradictions: [
        "Tiếng đàn lúc 23:30 không phù hợp với thời điểm tử vong.",
        "Thanh Mai khai ở phòng hồ sơ nhưng camera ghi nhận bà rời khỏi đó.",
        "Thiết bị phát âm thanh được cấu hình bằng tài khoản quản lý của Thanh Mai.",
        "Di chúc mới khiến Thanh Mai mất quyền quản lý tài sản.",
      ],
      evidenceExplanations: [
        {
          evidenceId: "e2",
          explanation: "Tách trà là phương tiện đưa chất độc vào cơ thể nạn nhân.",
        },
        {
          evidenceId: "e3",
          explanation: "Khoảng thời gian tử vong bác bỏ lời khai rằng nạn nhân còn sống lúc 23:30.",
        },
        {
          evidenceId: "e8",
          explanation: "Thiết bị cho phép phát nhạc tự động, không cần người chơi.",
        },
        {
          evidenceId: "e9",
          explanation: "Bản nhạc là bản ghi âm được chuẩn bị trước.",
        },
        {
          evidenceId: "e10",
          explanation: "Thanh Mai có động cơ tài chính trực tiếp.",
        },
        {
          evidenceId: "e11",
          explanation: "Dấu vết cấu hình thiết bị kết nối Thanh Mai với kế hoạch tạo alibi giả.",
        },
      ],
      timelineExplanation:
        "Thanh Mai chuẩn bị thiết bị phát nhạc trước khi án mạng xảy ra, sau đó nạn nhân uống trà có độc và tử vong. Đến 23:30, bản ghi âm tự động phát để tạo ra mốc thời gian giả.",
    },

    scoring: {
      total: 100,
      evidence: 30,
      contradictions: 30,
      deduction: 15,
      verdict: 15,
      method: 10,
      hintPenaltyPerUse: 5,
    },
  }),
  base({
    id: "case-007",
    slug: "nguoi-chet-trong-buc-anh",
    code: "CASE-007",
    flowVersion: 2,
    title: "Người chết trong bức ảnh",
    subtitle: "Bức ảnh được chụp sau khi người trong ảnh đã chết",
    description:
      "Nhiếp ảnh gia Nguyễn Đức Thành được tìm thấy tử vong trong studio riêng. Studio là nơi anh làm việc, gặp khách hàng và lưu giữ nhiều tài liệu nghề nghiệp. Vụ việc gây chú ý vì xung quanh nạn nhân có một bức ảnh liên quan trực tiếp đến những giờ cuối cùng. Ở thời đại mọi thứ đều có thể được chụp, chỉnh sửa và gửi đi, một bức ảnh vừa có thể là ký ức, vừa có thể là câu hỏi. Những người liên quan đến Thành gồm trợ lý studio, người mẫu, chủ gallery và đối tác kinh doanh. Họ đều có mối liên hệ công việc với nạn nhân và đều xuất hiện trong bối cảnh trước khi vụ việc được phát hiện. Hồ sơ vụ án kéo điều tra viên vào một thế giới quen thuộc nhưng dễ đánh lừa: hình ảnh, tệp dữ liệu, lịch sử chỉnh sửa và các thiết bị điện tử. Đây không chỉ là câu chuyện về một cái chết, mà còn là câu chuyện về cách một hình ảnh được tạo ra và được hiểu. Người điều tra cần tách biệt điều mắt thấy với điều dữ liệu xác nhận. Một chi tiết đẹp trên ảnh chưa chắc phản ánh sự thật của thời điểm đó. Vụ án đòi hỏi sự cẩn trọng với công nghệ, với lời khai và với những suy luận vội vàng.",
    cover_image: "https://images.unsplash.com/photo-1452587925148-ce544e77e70d",
    thumb_image: "https://images.unsplash.com/photo-1452587925148-ce544e77e70d",
    location: "Studio Ánh Bạc, Hà Nội",
    time_label: "Đêm 08/12/2026",
    difficulty: "hard",
    duration_minutes: 45,
    tags: ["photography", "forensics", "fake-evidence", "alibi"],
    status: "published",
    is_daily: 0,
    is_featured: 1,
    sort_order: 70,
    unlock_at: null,
    published_at: Date.now(),
    created_at: Date.now(),
    updated_at: Date.now(),

    briefing: {
      summary:
        "Nhiếp ảnh gia Nguyễn Đức Thành được phát hiện tử vong trong studio riêng, trong bối cảnh công việc và các mối quan hệ nghề nghiệp đang có nhiều căng thẳng. Hồ sơ ban đầu cho thấy đây là một vụ việc không thể xử lý chỉ bằng cảm quan hiện trường. Bức ảnh liên quan đến nạn nhân nhanh chóng trở thành một phần quan trọng của hồ sơ. Những người có mặt trong mạng lưới liên quan gồm Trần Khánh Vy (trợ lý studio), Hoàng Gia Linh (người mẫu), Phạm Tuấn Kiệt (chủ gallery) và Lâm Nhật Quang (đối tác kinh doanh). Mỗi người có lý do nghề nghiệp hoặc cá nhân để xuất hiện trong câu chuyện của Thành. Studio của nạn nhân chứa nhiều thiết bị, tệp ảnh và dấu vết làm việc, tạo ra cả cơ hội lẫn nhiễu thông tin cho quá trình điều tra. Hồ sơ ban đầu gồm biên bản hiện trường, các tệp ảnh, lời khai, dữ liệu kỹ thuật và tài liệu liên quan đến hoạt động của studio. Điều tra viên cần tiếp cận vụ án theo hai lớp: lớp con người và lớp dữ liệu. Lớp con người gồm động cơ, quan hệ, lịch hẹn và lời kể. Lớp dữ liệu gồm tệp, thời gian, thiết bị và lịch sử thao tác. Khi hai lớp này không khớp nhau, câu hỏi cần được đặt ra là vì sao. Mục tiêu ban đầu là hiểu đúng bối cảnh và thu thập đủ cơ sở trước khi kết luận.",
      mission:
        "Tìm ra ai đã giết Đức Thành, xác định bức ảnh được tạo ra như thế nào và giải mã thông điệp cuối cùng của nạn nhân.",
      location: "Studio Ánh Bạc, Hà Nội",
      timeLabel: "19:00 - 23:30, ngày 08/12/2026",
      hook: "Một bức ảnh không biết nói dối, hay chỉ là người xem chưa hiểu nó đang nói gì?",
    },

    victim: {
      name: "Nguyễn Đức Thành",
      age: 38,
      role: "Nhiếp ảnh gia chuyên nghiệp",
      bio: "Chủ studio Ánh Bạc, từng thực hiện nhiều dự án quảng cáo lớn. Gần đây anh phát hiện một vụ làm giả ảnh và chuẩn bị công bố bằng chứng.",
      cause: "Chấn thương vùng đầu do một vật cứng gây ra. Thời gian tử vong ước tính từ 21:10 đến 21:40.",
      image: "/img/case7/Nguyễn Đức Thành.png",
    },

    chapters: [
      {
        id: "c1",
        order: 1,
        title: "Bức ảnh cuối cùng",
        objective: "Phân tích hiện trường và xác định điểm bất thường của bức ảnh.",
        unlockNote: "Hồ sơ hiện trường và dữ liệu ảnh đã được mở.",
        briefingLine: {
          speaker: "Điều tra viên Minh",
          role: "Đội trọng án",
          text: "Nạn nhân để lại một bức ảnh trước khi chết. Nhưng dữ liệu trên ảnh đang khiến toàn bộ giả thuyết ban đầu trở nên vô lý.",
        },
        fileBundles: [{ id: "b1", code: "C07-HS01", label: "Hồ sơ hiện trường", docIds: ["d1", "d1p1", "d1p2", "d2"] }],
        unlocks: {
          docIds: ["d1", "d1p1", "d1p2", "d2"],
          suspectIds: [],
          board: true,
          notebook: true,
          hints: true,
        },
        gate: {
          readDocIds: ["d1", "d1p1", "d1p2", "d2"],
          assessment: {
            id: "c1_a1",
            prompt: "Hãy xác định tính xác thực của các dữ kiện.",
            items: [
              {
                id: "a1",
                statement: "Bức ảnh được ghi nhận tạo ra lúc 22:15.",
                correct: "true",
              },
              {
                id: "a2",
                statement: "Nạn nhân còn sống tại thời điểm 22:15.",
                correct: "false",
              },
              {
                id: "a3",
                statement: "Dữ liệu EXIF chứng minh chắc chắn thời điểm chụp thực tế.",
                correct: "false",
              },
            ],
          },
          task: {
            id: "c1_task_audit",
            type: "audit_stamps",
            stage: 1,
            speaker: "Điều tra viên Minh",
            speakerRole: "Đội trọng án",
            title: "NHẬN ĐỊNH",
            subtitle: "Rà soát hồ sơ hiện trường và bức ảnh cuối cùng",
            hint: "Đọc kỹ d2: đồng hồ trong ảnh chỉ 22:10; hồ sơ mới ghi nhận EXIF chứ chưa có kết quả giám định thời điểm chụp thực tế.",
            penalty: 10,
            options: [
              { id: "n1", label: "Thời gian EXIF của FINAL_LAST.jpg là 22:15 ngày 08/12/2026." },
              { id: "n2", label: "Trong ảnh, chiếc đồng hồ treo tường chỉ 22:15." },
              { id: "n3", label: "Ảnh được gửi từ tài khoản email của nạn nhân lúc 22:18." },
              { id: "n4", label: "Dữ liệu EXIF 22:15 đã được giám định là thời điểm chụp thực tế." },
            ],
            answer: { n1: "proven", n2: "refuted", n3: "proven", n4: "unknown" },
          },
        },
      },
      {
        id: "c2",
        order: 2,
        title: "Những người đứng sau ống kính",
        objective: "Tìm động cơ và kiểm tra lời khai của các nghi phạm.",
        unlockNote: "Hồ sơ các nghi phạm đã được mở.",
        briefingLine: {
          speaker: "Điều tra viên Minh",
          role: "Đội trọng án",
          text: "Mỗi người đều từng tiếp xúc với nạn nhân và bức ảnh. Hãy tìm xem ai có thể can thiệp vào dữ liệu hình ảnh.",
        },
        transition: {
          timeLabel: "07:20 05/10/2025 · STUDIO NGUYỄN ĐỨC THÀNH",
          title: "BỨC ẢNH KHÔNG PHẢI ĐỒNG HỒ",
          narrative: "Hiện trường cho thấy laptop đang mở phần mềm chỉnh sửa ảnh, thẻ nhớ máy ảnh bị tháo, nhưng chưa có dấu hiệu cạy cửa. Bức ảnh cuối cùng có EXIF 22:15 còn đồng hồ trong ảnh chỉ 22:10.",
          highlight: "EXIF 22:15 mới chỉ là dữ liệu ghi trong file, chưa phải thời điểm chụp thực tế.",
          nextLead: "Lấy lời khai những người có tiếp xúc với Thành để khoanh vùng ai có cơ hội và quyền can thiệp dữ liệu ảnh.",
          explain: "Chặng 1: D1 ghi laptop mở phần mềm chỉnh ảnh, thẻ nhớ bị tháo. D2 ghi EXIF 22:15, đồng hồ trong ảnh 22:10, ảnh gửi từ email nạn nhân lúc 22:18. Các dữ liệu này chưa đủ xác nhận nạn nhân còn sống lúc 22:15.",
          backgroundImage: "/img/case7/transition-c2.png",
        },
        fileBundles: [{ id: "b2", code: "C07-HS02", label: "Hồ sơ phỏng vấn", docIds: ["d3", "d4", "d5", "d6"] }],
        unlocks: {
          docIds: ["d3", "d4", "d5", "d6"],
          suspectIds: ["s1", "s2", "s3", "s4"],
          board: true,
          notebook: true,
          hints: true,
        },
        gate: {
          readDocIds: ["d3", "d4", "d5", "d6"],
          assessment: {
            id: "c2_a1",
            prompt: "Đối chiếu lời khai và các mối quan hệ.",
            items: [
              {
                id: "a1",
                statement: "Quang từng có quyền truy cập hệ thống lưu trữ ảnh.",
                correct: "true",
              },
              {
                id: "a2",
                statement: "Lan là người cuối cùng được xác nhận gặp nạn nhân.",
                correct: "false",
              },
              {
                id: "a3",
                statement: "Hải có động cơ liên quan đến một hợp đồng bị hủy.",
                correct: "true",
              },
            ],
          },
          task: {
            id: "c2_task_lineup",
            type: "suspect_lineup",
            stage: 2,
            speaker: "Điều tra viên Minh",
            speakerRole: "Đội trọng án",
            title: "Ai khai đã đến studio lúc 20:30, không thấy Thành và rời đi lúc 20:50?",
            subtitle: "Đối chiếu lời khai của những người từng tiếp xúc với nạn nhân.",
            hint: "Lời khai d5 cho biết người khai đến gặp Thành lúc 20:30 và về lúc 20:50.",
            penalty: 10,
            options: [
              { id: "s1", label: "Đỗ Minh Quang", image: "/img/case7/Đỗ Minh Quang.png", description: "Trợ lý nhiếp ảnh" },
              { id: "s2", label: "Vũ Ngọc Lan", image: "/img/case7/Vũ Ngọc Lan.png", description: "Bạn gái cũ" },
              { id: "s3", label: "Phạm Quốc Hải", image: "/img/case7/Phạm Quốc Hải.png", description: "Giám đốc công ty quảng cáo" },
              { id: "s4", label: "Trần Mỹ Dung", image: "/img/case7/Trần Mỹ Dung.png", description: "Nhân viên phòng hậu kỳ" },
            ],
            answer: "s3",
          },
        },
      },
      {
        id: "c3",
        order: 3,
        title: "Dữ liệu không biết nói dối?",
        objective: "Phân tích metadata, lịch sử chỉnh sửa và nguồn gốc bức ảnh.",
        unlockNote: "Hồ sơ kỹ thuật số đã được mở.",
        briefingLine: {
          speaker: "Điều tra viên Minh",
          role: "Đội trọng án",
          text: "Dữ liệu ảnh có thể bị thay đổi. Hãy tìm bản gốc, dấu vết chỉnh sửa và người đã can thiệp.",
        },
        transition: {
          timeLabel: "TRƯA 05/10/2025 · PHÒNG LẤY LỜI KHAI",
          title: "AI ĐẾN, AI ĐI, AI CÒN Ở LẠI",
          narrative: "Lời khai cho thấy Quang từng có quyền truy cập hệ thống ảnh, Hải có động cơ tranh cãi hợp đồng, còn Dung giữ chìa khóa phụ và từng được yêu cầu chỉnh ảnh cho dự án.",
          highlight: "Hải là người khai đến studio lúc 20:30 và rời lúc 20:50 khi không thấy Thành.",
          nextLead: "Chuyển sang dữ liệu kỹ thuật để kiểm tra ảnh nào là gốc, ảnh nào bị xử lý và lịch sử thao tác trên hệ thống.",
          explain: "Chặng 2: D3 cho thấy Quang từng có quyền truy cập nhưng khai rời 19:40. D5 ghi Hải đến 20:30, rời 20:50. D6 ghi Dung rời 17:30 nhưng có chìa khóa phụ và từng được Thành yêu cầu chỉnh ảnh. D4 cho thấy Lan hủy lịch chụp và ở nhà.",
          backgroundImage: "/img/case7/transition-c3.png",
        },
        fileBundles: [{ id: "b3", code: "C07-HS03", label: "Hồ sơ kỹ thuật số", docIds: ["d7", "d8", "d9"] }],
        unlocks: {
          docIds: ["d7", "d8", "d9"],
          suspectIds: ["s1", "s2", "s3", "s4"],
          board: true,
          notebook: true,
          hints: true,
        },
        gate: {
          readDocIds: ["d7", "d8", "d9"],
          question: {"id":"c3_q1","prompt":"Vì sao mốc EXIF 22:15 của bức ảnh không đủ tin cậy?","options":[{"id":"o0","label":"Vì máy ảnh luôn ghi sai giờ"},{"id":"o1","label":"Vì metadata đã bị thay đổi và ảnh có lịch sử xử lý sau đó"},{"id":"o2","label":"Vì ảnh không có người trong khung"}],"correctOptionId":"o1"},
          task: {
            id: "c3_task_pair",
            type: "contradiction_pair",
            stage: 3,
            speaker: "Điều tra viên Minh",
            speakerRole: "Đội trọng án",
            title: "Hai tài liệu nào cho thấy mốc 22:15 trên ảnh không khớp thời điểm chụp ảnh gốc?",
            subtitle: "Đối chiếu metadata ảnh gửi cảnh sát với báo cáo phân tích EXIF.",
            hint: "Ảnh gửi cảnh sát ghi EXIF 22:15; báo cáo EXIF cho biết ảnh RAW gốc được chụp lúc 20:05.",
            penalty: 10,
            badge: "HỒ SƠ KỸ THUẬT SỐ",
            options: [
              { id: "d2", label: "Bức ảnh cuối cùng", docId: "d2", code: "C07-TL02" },
              { id: "d7", label: "Báo cáo phân tích EXIF", docId: "d7", code: "C07-TL07" },
              { id: "d8", label: "Nhật ký máy chủ ảnh", docId: "d8", code: "C07-TL08" },
              { id: "d9", label: "Báo cáo giám định hình ảnh", docId: "d9", code: "C07-TL09" },
            ],
            answer: ["d2", "d7"],
          },
        },
      },
      {
        id: "c4",
        order: 4,
        title: "Sự thật sau tấm ảnh",
        objective: "Tái dựng quá trình tạo bức ảnh giả và xác định thủ phạm.",
        unlockNote: "Hồ sơ cuối cùng đã được mở.",
        briefingLine: {
          speaker: "Điều tra viên Minh",
          role: "Đội trọng án",
          text: "Bức ảnh không phải lời nhắn của người đã chết. Nó là công cụ của kẻ muốn chúng ta tin rằng nạn nhân vẫn còn sống.",
        },
        transition: {
          timeLabel: "CHIỀU 05/10/2025 · PHÒNG KỸ THUẬT SỐ",
          title: "DỮ LIỆU ĐÃ BỊ CHẠM TAY",
          narrative: "EXIF cho thấy ảnh RAW gốc chụp 20:05 còn file JPG tạo 20:52. Nhật ký máy chủ và giám định hình ảnh cho thấy ảnh đã qua xử lý và không phù hợp bối cảnh ánh sáng tối studio.",
          highlight: "Mốc EXIF 22:15 của file gửi đi không khớp với thời điểm ảnh gốc 20:05.",
          nextLead: "Mở báo cáo truy vết máy hậu kỳ để xác định ai đăng nhập, ai cắm USB và ai quay lại studio.",
          explain: "Chặng 3: D7 phân biệt ảnh RAW chụp 20:05 và JPG tạo 20:52 (khác tệp). D8 ghi đăng nhập/tải lên/xuất file trên máy chủ. D9 cho thấy bóng đổ phù hợp 17:00–18:00 và có dấu hiệu ghép/chỉnh. Vì vậy mốc 22:15 không đủ tin cậy làm bằng chứng nạn nhân còn sống.",
          backgroundImage: "/img/case7/transition-c4.png",
        },
        fileBundles: [{ id: "b4", code: "C07-HS04", label: "Hồ sơ kết luận", docIds: ["d10"] }],
        unlocks: {
          docIds: ["d10"],
          suspectIds: ["s1", "s2", "s3", "s4"],
          board: true,
          notebook: true,
          hints: true,
        },
        gate: {
          readDocIds: ["d10"],
          question: {"id":"c4_q1","prompt":"Ai là người có quyền và thao tác trực tiếp tạo ảnh giả?","options":[{"id":"o0","label":"Đỗ Minh Quang"},{"id":"o1","label":"Vũ Ngọc Lan"},{"id":"o2","label":"Phạm Quốc Hải"},{"id":"o3","label":"Trần Mỹ Dung"}],"correctOptionId":"o3"},
          task: {
            id: "c4_task_mcq",
            type: "mcq",
            stage: 4,
            speaker: "Điều tra viên Minh",
            speakerRole: "Đội trọng án",
            title: "Thiết bị nào được cắm vào laptop studio lúc 20:38 theo báo cáo truy vết máy hậu kỳ?",
            subtitle: "Đối chiếu lịch sử đăng nhập, USB và camera ngõ sau.",
            hint: "Báo cáo d10 ghi rõ USB cá nhân của ai được cắm vào laptop lúc 20:38.",
            penalty: 10,
            options: [
            { id: "o1", label: "Thẻ nhớ máy ảnh của Thành." },
            { id: "o2", label: "Ổ cứng ngoài của Quang." },
            { id: "o0", label: "USB cá nhân của Mỹ Dung." },
            { id: "o3", label: "Điện thoại của Hải." }
          ],
          answer: "o0",
          },
        },
      },
    ],

    suspects: [
      {
        id: "s1",
        name: "Đỗ Minh Quang",
        age: 36,
        role: "Trợ lý nhiếp ảnh",
        avatar: "/img/case7/Đỗ Minh Quang.png",
        bio: "Làm việc với Thành trong nhiều năm, có quyền truy cập kho ảnh và thiết bị studio.",
        alibi: "Khai rằng rời studio lúc 20:30.",
        motive: "Có liên quan đến việc chỉnh sửa và làm giả ảnh trong một dự án lớn.",
        traits: ["Thành thạo công nghệ", "Kín đáo", "Thực dụng"],
      },
      {
        id: "s2",
        name: "Vũ Ngọc Lan",
        age: 32,
        role: "Bạn gái cũ",
        avatar: "/img/case7/Vũ Ngọc Lan.png",
        bio: "Từng là người mẫu trong các dự án của Thành và có quan hệ tình cảm phức tạp với anh.",
        alibi: "Khai rằng ở nhà từ 20:00.",
        motive: "Mâu thuẫn vì một bộ ảnh riêng tư có nguy cơ bị công bố.",
        traits: ["Cảm xúc", "Bí ẩn", "Cứng rắn"],
      },
      {
        id: "s3",
        name: "Phạm Quốc Hải",
        age: 41,
        role: "Giám đốc công ty quảng cáo",
        avatar: "/img/case7/Phạm Quốc Hải.png",
        bio: "Đối tác làm ăn của nạn nhân, vừa bị hủy một hợp đồng quan trọng.",
        alibi: "Khai đã gặp khách hàng tại nhà hàng.",
        motive: "Có thể mất hàng tỷ đồng nếu vụ làm giả ảnh bị phanh phui.",
        traits: ["Quyền lực", "Tham vọng", "Lạnh lùng"],
      },
      {
        id: "s4",
        name: "Trần Mỹ Dung",
        age: 27,
        role: "Nhân viên phòng hậu kỳ",
        avatar: "/img/case7/Trần Mỹ Dung.png",
        bio: "Phụ trách chỉnh sửa và xử lý ảnh tại studio.",
        alibi: "Khai rằng làm việc tại nhà.",
        motive: "Có mâu thuẫn với nạn nhân vì bị quy trách nhiệm cho sai sót của dự án.",
        traits: ["Tỉ mỉ", "Thông minh", "Ít nói"],
      },
    ],

    documents: [
      {
        id: "d1",
        
        code: "C07-TL01",
        title: "Biên bản hiện trường studio",
        type: "report",
        chapter: 1,
        description: "Mô tả vị trí thi thể và tình trạng studio.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nBIÊN BẢN HIỆN TRƯỜNG STUDIO\nSố: CASE-007-HS (hư cấu)\nThời gian lập: 05/10/2025\nĐịa điểm: Studio Nguyễn Đức Thành (hư cấu)\nCán bộ lập biên bản: Tổ hiện trường (hư cấu)\n\nNỘI DUNG GHI NHẬN:\nMáy tính vẫn đang hoạt động, màn hình hiển thị một thư mục ảnh mang tên FINAL_08.\nKhông có dấu hiệu cửa bị phá.\nNạn nhân: Nguyễn Đức Thành (nam, 34 tuổi), tử vong trong phòng chụp.\nTrên bàn có laptop đang mở phần mềm chỉnh sửa ảnh.\nMáy ảnh đặt trên tripod, thẻ nhớ đã bị tháo.\nĐèn studio còn bật.\nCửa chính mở, cửa sau khóa từ bên trong.\n\nGHI CHÚ:\n- Tài liệu phục vụ công tác điều tra/giảng dạy (hư cấu).\n- Thông tin được giữ nguyên theo nội dung ghi nhận ban đầu.\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Biên bản lập tại studio Nguyễn Đức Thành, ghi nhận hiện trạng phòng chụp và thiết bị tại chỗ.\n- Các chi tiết “laptop đang mở phần mềm chỉnh sửa ảnh”, “máy ảnh đặt trên tripod, thẻ nhớ đã bị tháo”, “đèn studio còn bật” được chụp ảnh hiện trạng.\n- Tình trạng cửa (“cửa chính mở, cửa sau khóa từ bên trong”) được ghi nhận để đối chiếu với lời khai và camera.\n- Tài liệu này là cơ sở cho các bước phân tích EXIF, nhật ký máy chủ và truy vết máy hậu kỳ.",
        evidenceIds: ["e1", "e2"],
      },
            {
        id: "d1p1",
        title: "Ảnh hiện trường",
        type: "photo",
        chapter: 1,
        description: "",
        image: "/img/nguoi-chet-trong-buc-anh/doc-d1.png",
        content: "-",
      },
      {
        id: "d1p2",
        title: "Ảnh hiện trường",
        type: "photo",
        chapter: 1,
        description: "",
        image: "/img/nguoi-chet-trong-buc-anh/doc-d1b.png",
        content: "-",
      },
{
        id: "d2",
        code: "C07-TL02",
        title: "Bức ảnh cuối cùng",
        type: "photo",
        chapter: 1,
        description: "Bức ảnh được gửi đến cảnh sát.",
        image: "/img/case7/FINAL_LAST.png",
        content: `HỒ SƠ ẢNH CUỐI CÙNG

Tên file: FINAL_LAST.jpg

Thời gian EXIF: 22:15 ngày 08/12/2026.

Trong ảnh, Nguyễn Đức Thành ngồi trên chiếc ghế quen thuộc tại studio.

Phía sau là chiếc đồng hồ treo tường chỉ 22:10.

Ánh sáng trong ảnh cho thấy có một nguồn sáng nhân tạo đặt phía bên trái.

Ảnh được gửi từ tài khoản email của nạn nhân lúc 22:18.`,
        evidenceIds: ["e3"],
      },
      {
        id: "d3",
        code: "C07-TL03",
        declarantId: "s1",
        title: "Lời khai Đỗ Minh Quang",
        type: "statement",
        chapter: 2,
        description: "Lời khai của trợ lý nhiếp ảnh.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI / TƯỜNG TRÌNH\nSố: CASE-007-LK (hư cấu)\nLời khai Đỗ Minh Quang\nThời gian: 06/10/2025\nĐịa điểm: Cơ quan điều tra (hư cấu)\nNgười khai: Đỗ Minh Quang (đối tác kinh doanh)\nCán bộ ghi lời khai: Điều tra viên (hư cấu)\n\nI. Thông tin người khai\n- Họ tên: Đỗ Minh Quang.\n- Vai trò liên quan: đối tác kinh doanh của Nguyễn Đức Thành.\n\nII. Nội dung trình bày\nTối 04/10 tôi đến studio lúc 19:00 để bàn chuyện hợp đồng.\nRời đi khoảng 19:40.\nSau đó tôi không quay lại.\n\nIII. Ghi nhận bổ sung\n- Lời khai cung cấp mốc đến/lúc rời studio (19:00 - 19:40 ngày 04/10).\n- Các mốc thời gian này sẽ được đối chiếu với dữ liệu camera, nhật ký ra vào và các lời khai khác.\n\n\nHỏi: Trong thời gian có mặt tại studio (19:00-19:40), anh có gặp ai khác không?\nĐáp: Tôi không gặp ai khác trong khoảng thời gian tôi trình bày.\n\nHỏi: Sau khi rời lúc 19:40, anh có quay lại studio hoặc liên hệ để vào lại không?\nĐáp: Không. Sau đó tôi không quay lại.\n\nHỏi: Anh có muốn bổ sung hay chỉnh sửa điểm nào trong lời khai này không?\nĐáp: Không. Tôi đã khai đúng sự thật.\n\nNgười khai xác nhận lời khai đúng sự thật và đã nghe đọc lại biên bản (hư cấu).\nTôi từng có quyền truy cập máy chủ ảnh, nhưng đã bị anh Thành thay đổi mật khẩu từ tuần trước.",
        evidenceIds: ["e4"],
      },
      {
        id: "d4",
        code: "C07-TL04",
        declarantId: "s2",
        title: "Lời khai Vũ Ngọc Lan",
        type: "statement",
        chapter: 2,
        description: "Lời khai của bạn gái cũ.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI / TƯỜNG TRÌNH\nSố: CASE-007-LK (hư cấu)\nLời khai Vũ Ngọc Lan\nThời gian: 06/10/2025\nĐịa điểm: Cơ quan điều tra (hư cấu)\nNgười khai: Vũ Ngọc Lan (người mẫu)\nCán bộ ghi lời khai: Điều tra viên (hư cấu)\n\nI. Thông tin người khai\n- Họ tên: Vũ Ngọc Lan.\n- Vai trò liên quan: người mẫu có lịch làm việc với Nguyễn Đức Thành.\n\nII. Nội dung trình bày\nTôi có hẹn chụp với anh Thành lúc 18:00 nhưng anh hủy.\nTối đó tôi ở nhà.\nTôi không đến studio.\n\nIII. Ghi nhận bổ sung\n- Người khai xác nhận có lịch hẹn 18:00 nhưng cho biết buổi chụp bị hủy.\n- Lời khai về việc ở nhà tối đó cần được đối chiếu với các nguồn dữ liệu liên quan khi có.\n\n\nHỏi: Việc hủy lịch chụp 18:00 được thông báo cho chị bằng cách nào?\nĐáp: Tôi chỉ xác nhận là buổi chụp bị hủy như đã trình bày.\n\nHỏi: Tối đó chị có đến khu vực studio vào thời điểm nào khác không?\nĐáp: Không. Tôi không đến studio.\n\nHỏi: Chị có muốn bổ sung hay chỉnh sửa điểm nào trong lời khai này không?\nĐáp: Không. Tôi đã trình bày đúng sự thật.\n\nNgười khai xác nhận lời khai đúng sự thật và đã nghe đọc lại biên bản (hư cấu).\nTôi có nhắn tin cho anh ấy lúc 21:00 nhưng không nhận được phản hồi.",
        evidenceIds: ["e5"],
      },
      {
        id: "d5",
        code: "C07-TL05",
        declarantId: "s3",
        title: "Lời khai Phạm Quốc Hải",
        type: "statement",
        chapter: 2,
        description: "Lời khai của đối tác kinh doanh.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI / TƯỜNG TRÌNH\nSố: CASE-007-LK (hư cấu)\nLời khai Phạm Quốc Hải\nThời gian: 06/10/2025\nĐịa điểm: Cơ quan điều tra (hư cấu)\nNgười khai: Phạm Quốc Hải (chủ gallery)\nCán bộ ghi lời khai: Điều tra viên (hư cấu)\n\nI. Thông tin người khai\n- Họ tên: Phạm Quốc Hải.\n- Vai trò liên quan: chủ gallery có hợp tác với Nguyễn Đức Thành.\n\nII. Nội dung trình bày\nTôi đến gặp Thành lúc 20:30 để lấy ảnh triển lãm.\nKhông thấy anh ấy nên tôi về lúc 20:50.\nChúng tôi có tranh cãi tiền hoa hồng nhưng không nghiêm trọng.\n\nIII. Ghi nhận bổ sung\n- Lời khai cung cấp mốc có mặt tại studio từ 20:30 đến 20:50 ngày 04/10.\n- Người khai nêu có tranh cãi tiền hoa hồng nhưng đánh giá mức độ không nghiêm trọng; nội dung này cần đối chiếu với các tài liệu và lời khai khác.\n\n\nHỏi: Khi đến lúc 20:30 không thấy anh Thành, anh có thử liên hệ hay chờ thêm không?\nĐáp: Tôi chờ một khoảng rồi rời đi lúc 20:50 như đã trình bày.\n\nHỏi: Anh có quay lại studio sau 20:50 không?\nĐáp: Không, tôi không quay lại.\n\nHỏi: Anh có muốn bổ sung hay chỉnh sửa điểm nào trong lời khai này không?\nĐáp: Không. Tôi đã khai đúng sự thật.\n\nNgười khai xác nhận lời khai đúng sự thật và đã nghe đọc lại biên bản (hư cấu).\nThành đã đe dọa công bố một số tài liệu liên quan đến dự án quảng cáo.",
        evidenceIds: ["e6"],
      },
      {
        id: "d6",
        code: "C07-TL06",
        declarantId: "s4",
        title: "Lời khai Trần Mỹ Dung",
        type: "statement",
        chapter: 2,
        description: "Lời khai của nhân viên hậu kỳ.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN GHI LỜI KHAI / TƯỜNG TRÌNH\nSố: CASE-007-LK (hư cấu)\nLời khai Trần Mỹ Dung\nThời gian: 06/10/2025\nĐịa điểm: Cơ quan điều tra (hư cấu)\nNgười khai: Trần Mỹ Dung (trợ lý studio)\nCán bộ ghi lời khai: Điều tra viên (hư cấu)\n\nI. Thông tin người khai\n- Họ tên: Trần Mỹ Dung.\n- Vai trò liên quan: trợ lý studio của Nguyễn Đức Thành.\n\nII. Nội dung trình bày\nTôi rời studio lúc 17:30 khi hết giờ làm.\nTôi có chìa khóa phụ nhưng tối đó không quay lại.\nAnh Thành nói sẽ ở lại chỉnh ảnh một mình.\n\nIII. Ghi nhận bổ sung\n- Người khai xác nhận rời studio lúc 17:30 và cho biết có giữ chìa khóa phụ.\n- Người khai khẳng định tối đó không quay lại studio; thông tin này cần đối chiếu với dữ liệu kỹ thuật và camera liên quan.\n\n\nHỏi: Chìa khóa phụ của chị được giữ và sử dụng như thế nào?\nĐáp: Tôi có chìa khóa phụ nhưng tối đó tôi không quay lại.\n\nHỏi: Khi rời studio lúc 17:30, chị có thấy ai ở lại hoặc dự kiến đến sau đó không?\nĐáp: Tôi chỉ biết anh Thành nói sẽ ở lại chỉnh ảnh một mình.\n\nHỏi: Chị có muốn bổ sung hay chỉnh sửa điểm nào trong lời khai này không?\nĐáp: Không. Tôi đã khai đúng sự thật.\n\nNgười khai xác nhận lời khai đúng sự thật và đã nghe đọc lại biên bản (hư cấu).\nThành từng yêu cầu tôi chỉnh sửa một bức ảnh để phục vụ dự án.",
        evidenceIds: ["e7"],
      },
      {
        id: "d7",
        code: "C07-TL07",
        title: "Báo cáo phân tích EXIF",
        type: "report",
        chapter: 3,
        description: "Kiểm tra metadata của bức ảnh.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nBÁO CÁO PHÂN TÍCH EXIF\nSố: CASE-007-HS (hư cấu)\nThời gian lập: 06/10/2025\nĐơn vị: Kỹ thuật số (hư cấu)\n\nNỘI DUNG GHI NHẬN:\nTrường thời gian chụp có dấu hiệu bị ghi đè.\nẢnh gốc (RAW): chụp 20:05 bằng máy ảnh studio.\nẢnh gửi cảnh sát (JPG): tạo 20:52 bằng phần mềm chỉnh sửa trên laptop.\nDung lượng và metadata cho thấy đây là hai tệp khác nhau.\n\nGHI CHÚ:\n- Tài liệu phục vụ công tác điều tra/giảng dạy (hư cấu).\n- Thông tin được giữ nguyên theo nội dung ghi nhận ban đầu.\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Báo cáo phân tích EXIF đối chiếu hai tệp: ảnh RAW và ảnh JPG gửi trong hồ sơ.\n- Chênh lệch mốc tạo (20:05 RAW, 20:52 JPG) và sự khác nhau về metadata/dung lượng là dữ liệu kỹ thuật cần được giải thích.\n- Kết quả phân tích chỉ xác nhận đặc điểm tệp; việc ai thao tác cần đối chiếu với nhật ký máy chủ và truy vết máy hậu kỳ.\n- Bản sao hash tệp được lưu để bảo đảm toàn vẹn dữ liệu.",
        evidenceIds: ["e8"],
      },
      {
        id: "d8",
        code: "C07-TL08",
        title: "Nhật ký máy chủ ảnh",
        type: "report",
        chapter: 3,
        description: "Lịch sử thao tác với kho ảnh.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nNHẬT KÝ MÁY CHỦ ẢNH\nSố: CASE-007-HS (hư cấu)\nNguồn: Máy chủ lưu trữ ảnh studio (hư cấu)\nThời gian trích xuất: 06/10/2025\n\nNỘI DUNG GHI NHẬN:\n21:52 - File được xuất lại dưới tên FINAL_LAST.jpg.\n20:49 - Đăng nhập từ laptop studio.\n20:52 - Tải lên tệp IMG_2048_edit.jpg.\n20:55 - Đăng xuất.\nTài khoản sử dụng: admin_studio.\n\nGHI CHÚ:\n- Tài liệu phục vụ công tác điều tra/giảng dạy (hư cấu).\n- Thông tin được giữ nguyên theo nội dung ghi nhận ban đầu.\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Nhật ký máy chủ ảnh ghi nhận hoạt động đăng nhập/tải tệp/đăng xuất trên hệ thống lưu trữ ảnh studio.\n- Mốc 20:49-20:55 và tài khoản admin_studio cần được đối chiếu với người có quyền truy cập và dữ liệu trên laptop studio.\n- Nhật ký hệ thống chỉ phản ánh tài khoản sử dụng tại thời điểm thao tác.\n- Cần đọc cùng báo cáo EXIF và báo cáo truy vết máy hậu kỳ để tránh suy luận vội.",
        evidenceIds: ["e9"],
      },
      {
        id: "d9",
        code: "C07-TL09",
        title: "Báo cáo giám định hình ảnh",
        type: "report",
        chapter: 3,
        description: "Kiểm tra sự khác biệt giữa ảnh gốc và ảnh cuối.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nBÁO CÁO GIÁM ĐỊNH HÌNH ẢNH\nSố: CASE-007-HS (hư cấu)\nThời gian lập: 06/10/2025\nĐơn vị: Giám định hình ảnh (hư cấu)\n\nNỘI DUNG GHI NHẬN:\nBức ảnh cuối cùng là ảnh ghép từ một hình ảnh cũ.\nPhân tích bóng đổ trong ảnh JPG:\nGóc bóng phù hợp nguồn sáng lúc 17:00-18:00.\nKhông phù hợp ánh sáng nhân tạo buổi tối trong studio.\nCó dấu hiệu ghép/chỉnh vùng sáng.\n\nGHI CHÚ:\n- Tài liệu phục vụ công tác điều tra/giảng dạy (hư cấu).\n- Thông tin được giữ nguyên theo nội dung ghi nhận ban đầu.\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Báo cáo giám định hình ảnh tập trung vào góc bóng đổ và dấu hiệu ghép/chỉnh vùng sáng trong ảnh JPG.\n- Kết luận “góc bóng phù hợp nguồn sáng lúc 17:00-18:00, không phù hợp ánh sáng nhân tạo buổi tối trong studio” là đánh giá chuyên môn bước đầu.\n- Nhận định này cần được đối chiếu với thời gian tạo tệp, dữ liệu máy chủ và lời khai liên quan.\n- Tài liệu dùng để hỗ trợ đánh giá tính nhất quán của ảnh, không tự thân kết luận toàn bộ diễn biến vụ việc.",
        evidenceIds: ["e10"],
      },
      {
        id: "d10",
        code: "C07-TL10",
        title: "Báo cáo truy vết máy hậu kỳ",
        type: "report",
        chapter: 4,
        description: "Báo cáo cuối cùng về người chỉnh sửa bức ảnh.",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nĐƠN VỊ LẬP HỒ SƠ\nBÁO CÁO TRUY VẾT MÁY HẬU KỲ\nSố: CASE-007-HS (hư cấu)\nThời gian lập: 06/10/2025\nĐơn vị: Tổ điều tra tổng hợp (hư cấu)\n\nNỘI DUNG GHI NHẬN:\nMáy tính hậu kỳ được đăng nhập bằng tài khoản cá nhân của Trần Mỹ Dung.\nLaptop studio có lịch sử mở file RAW lúc 20:40.\nTài khoản đăng nhập máy là Mỹ Dung (trợ lý) theo mật khẩu cá nhân.\nUSB cá nhân của Mỹ Dung được cắm vào laptop lúc 20:38.\nCamera ngõ sau ghi nhận Mỹ Dung quay lại studio lúc 20:20.\n\nGHI CHÚ:\n- Tài liệu phục vụ công tác điều tra/giảng dạy (hư cấu).\n- Thông tin được giữ nguyên theo nội dung ghi nhận ban đầu.\n\nPHỤ LỤC BỔ SUNG HỒ SƠ (HƯ CẤU)\n- Báo cáo tổng hợp truy vết từ laptop studio, lịch sử đăng nhập tài khoản và dữ liệu camera ngõ sau.\n- Các mốc 20:20, 20:38, 20:40 cần được đối chiếu với EXIF (20:05/20:52) và nhật ký máy chủ (20:49-20:55).\n- Thông tin “tài khoản đăng nhập máy là Mỹ Dung (trợ lý)” và “USB cá nhân của Mỹ Dung được cắm” là dữ liệu truy vết cần đánh giá trong bối cảnh quyền truy cập.\n- Đây là tài liệu tổng hợp phục vụ điều tra, cần đọc cùng lời khai và biên bản thu giữ thiết bị.",
        evidenceIds: ["e11"],
      },
      {
        id: "d11",
        code: "C07-TL11",
        title: "Đơn tiếp nhận tin báo",
        type: "report",
        chapter: 1,
        description: "Ghi nhận tiếp nhận tin báo tại studio (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nPHIẾU TIẾP NHẬN TIN BÁO\nSố: 07/TN (hư cấu)\nThời gian tiếp nhận: 07:30 ngày 05/10/2025\nCán bộ tiếp nhận: Trực ban (hư cấu)\n\nI. Nguồn tin báo\n- Tin báo liên quan đến studio của Nguyễn Đức Thành.\n\nII. Nội dung tin báo\n- Phát hiện Nguyễn Đức Thành tử vong trong phòng chụp tại studio.\n- Hiện trường có thiết bị đang bật và laptop mở phần mềm chỉnh sửa ảnh (theo báo tin ban đầu).\n\nIII. Xử lý ban đầu\n- Điều phối tổ công tác đến hiện trường studio.\n- Yêu cầu giữ nguyên trạng thiết bị, máy tính, máy ảnh và khu vực cửa ra vào để phục vụ khám nghiệm.",
        evidenceIds: [],
      },
      {
        id: "d12",
        code: "C07-TL12",
        title: "Biên bản niêm phong vật chứng",
        type: "report",
        chapter: 2,
        description: "Niêm phong máy ảnh, thẻ nhớ, laptop và dữ liệu liên quan (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN NIÊM PHONG, THU GIỮ VẬT CHỨNG\nSố: 07/NP (hư cấu)\nThời gian lập: 09:00 ngày 05/10/2025\nĐịa điểm: Studio Nguyễn Đức Thành\n\nI. Vật chứng/thiết bị thu giữ (tóm tắt)\n1. Máy ảnh đặt trên tripod — thu giữ, niêm phong.\n2. Thẻ nhớ (đã tháo khỏi máy tại hiện trường) — niêm phong riêng.\n3. Laptop đang mở phần mềm chỉnh sửa ảnh — thu giữ theo quy trình dữ liệu điện tử.\n4. Dữ liệu máy chủ ảnh/log liên quan — sao lưu, lập biên bản trích xuất.\n5. Thiết bị lưu trữ/USB (nếu có) — thu giữ theo quy trình.\n\nII. Ghi nhận\n- Chụp ảnh hiện trạng trước khi tháo lắp/di chuyển thiết bị.\n- Việc thu giữ dữ liệu điện tử ưu tiên bảo toàn toàn vẹn dữ liệu (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d13",
        code: "C07-TL13",
        title: "Biên bản khám nghiệm tử thi chi tiết",
        type: "report",
        chapter: 2,
        description: "Khám nghiệm tử thi bước đầu/chi tiết phạm vi hiện có (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nTRUNG TÂM PHÁP Y\nBIÊN BẢN KHÁM NGHIỆM TỬ THI (BƯỚC ĐẦU / CHI TIẾT PHẠM VI HỒ SƠ)\nSố: 07/PKTT (hư cấu)\nThời gian lập: 06/10/2025\nNạn nhân: Nguyễn Đức Thành (nam, 34 tuổi)\n\nI. Căn cứ\n- Biên bản hiện trường studio (05/10/2025): nạn nhân tử vong trong phòng chụp.\n\nII. Ghi nhận khám nghiệm bước đầu\n- Ghi nhận tình trạng tử vong tại hiện trường theo biên bản khám nghiệm.\n- Thu mẫu xét nghiệm theo quy trình; chờ kết luận nguyên nhân tử vong chính thức.\n- Không đưa ra nhận định vượt ngoài phạm vi tài liệu và kết quả xét nghiệm hiện có.\n\nIII. Ghi chú\n- Kết luận nguyên nhân/thời điểm tử vong cần căn cứ kết quả giám định chính thức.\n- Tài liệu phục vụ điều tra (hư cấu).",
        evidenceIds: [],
      },
      {
        id: "d14",
        code: "C07-TL14",
        title: "Biên bản lời khai bổ sung / đối chất ngắn",
        type: "statement",
        chapter: 2,
        description: "Đối chiếu lời khai trợ lý với dữ liệu truy vết máy (hư cấu).",
        content:
          "CƠ QUAN CẢNH SÁT ĐIỀU TRA (HƯ CẤU)\nBIÊN BẢN LỜI KHAI BỔ SUNG / ĐỐI CHẤT NGẮN\nSố: 07/BS-DC (hư cấu)\nThời gian: 06/10/2025\nNgười tham gia: Trần Mỹ Dung (trợ lý studio); Điều tra viên (hư cấu)\n\nHỏi: Chị xác nhận đã rời studio lúc 17:30 và tối đó không quay lại?\nĐáp: Đúng. Tôi rời studio lúc 17:30 khi hết giờ làm. Tôi có chìa khóa phụ nhưng tối đó không quay lại.\n\nHỏi: Báo cáo truy vết cho thấy tài khoản đăng nhập máy là Mỹ Dung theo mật khẩu cá nhân, USB cá nhân của Mỹ Dung được cắm lúc 20:38, và camera ngõ sau ghi nhận Mỹ Dung quay lại studio lúc 20:20. Chị giải thích?\nĐáp: Tôi đã nghe nội dung đối chiếu. Tôi cần xem lại các dữ liệu này.\n\nHỏi: Chị có muốn bổ sung hay chỉnh sửa lời khai ban đầu không?\nĐáp: Tôi giữ nguyên lời khai đã trình bày tại thời điểm đó, và đề nghị được đối chiếu thêm với dữ liệu kỹ thuật.\n\nBiên bản được đọc lại cho người liên quan nghe, xác nhận và ký tên (hư cấu).",
        evidenceIds: [],
      },
    ],

    evidence: [
      {
        id: "e1",
        label: "Hiện trường studio",
        description: "Không có dấu hiệu cửa bị phá.",
        icon: "building",
        sourceDocId: "d1",
        chapter: 1,
        pointValue: 10,
        critical: false,
        sourceExcerpt: "Không có dấu hiệu cửa bị phá.",
      },
      {
        id: "e2",
        label: "Máy tính đang hoạt động",
        description: "Máy tính có thể chứa lịch sử xử lý ảnh.",
        icon: "monitor",
        sourceDocId: "d1",
        chapter: 1,
        pointValue: 10,
        critical: false,
        sourceExcerpt: "Máy tính vẫn đang hoạt động, màn hình hiển thị một thư mục ảnh mang tên FINAL_08.",
      },
      {
        id: "e3",
        label: "Bức ảnh 22:15",
        description: "Bức ảnh có dấu thời gian sau khi nạn nhân đã tử vong.",
        icon: "image",
        sourceDocId: "d2",
        chapter: 1,
        pointValue: 20,
        critical: true,
        sourceExcerpt: "Thời gian EXIF: 22:15 ngày 08/12/2026.",
      },
      {
        id: "e4",
        label: "Quyền truy cập máy chủ",
        description: "Quang từng có quyền truy cập kho ảnh.",
        icon: "database",
        sourceDocId: "d3",
        chapter: 2,
        pointValue: 10,
        critical: false,
        sourceExcerpt: "Tôi từng có quyền truy cập máy chủ ảnh, nhưng đã bị anh Thành thay đổi mật khẩu từ tuần trước.",
      },
      {
        id: "e5",
        label: "Tin nhắn không hồi đáp",
        description: "Lan nhắn tin nhưng không nhận được phản hồi.",
        icon: "message-square",
        sourceDocId: "d4",
        chapter: 2,
        pointValue: 5,
        critical: false,
        sourceExcerpt: "Tôi có nhắn tin cho anh ấy lúc 21:00 nhưng không nhận được phản hồi.",
      },
      {
        id: "e6",
        label: "Hợp đồng bị đe dọa",
        description: "Hải có động cơ tài chính.",
        icon: "file",
        sourceDocId: "d5",
        chapter: 2,
        pointValue: 10,
        critical: false,
        sourceExcerpt: "Thành đã đe dọa công bố một số tài liệu liên quan đến dự án quảng cáo.",
      },
      {
        id: "e7",
        label: "Kiến thức hậu kỳ",
        description: "Dung biết cách xử lý và chỉnh sửa ảnh.",
        icon: "image",
        sourceDocId: "d6",
        chapter: 2,
        pointValue: 10,
        critical: false,
        sourceExcerpt: "Thành từng yêu cầu tôi chỉnh sửa một bức ảnh để phục vụ dự án.",
      },
      {
        id: "e8",
        label: "Metadata bị ghi đè",
        description: "Dữ liệu thời gian của bức ảnh đã bị thay đổi.",
        icon: "clock",
        sourceDocId: "d7",
        chapter: 3,
        pointValue: 20,
        critical: true,
        sourceExcerpt: "Trường thời gian chụp có dấu hiệu bị ghi đè.",
      },
      {
        id: "e9",
        label: "Lịch sử xuất ảnh",
        description: "Ảnh được xuất lại sau thời điểm nạn nhân đã tử vong.",
        icon: "database",
        sourceDocId: "d8",
        chapter: 3,
        pointValue: 20,
        critical: true,
        sourceExcerpt: "21:52 - File được xuất lại dưới tên FINAL_LAST.jpg.",
      },
      {
        id: "e10",
        label: "Ảnh ghép",
        description: "Bức ảnh không phản ánh thời điểm thực tế.",
        icon: "image",
        sourceDocId: "d9",
        chapter: 3,
        pointValue: 20,
        critical: true,
        sourceExcerpt: "Bức ảnh cuối cùng là ảnh ghép từ một hình ảnh cũ.",
      },
      {
        id: "e11",
        label: "Truy vết tài khoản hậu kỳ",
        description: "Dung có liên hệ trực tiếp với quá trình tạo ảnh giả.",
        icon: "fingerprint",
        sourceDocId: "d10",
        chapter: 4,
        pointValue: 25,
        critical: true,
        sourceExcerpt: "Máy tính hậu kỳ được đăng nhập bằng tài khoản cá nhân của Trần Mỹ Dung.",
      },
    ],

    dialogues: {
      s1: {
        suspectId: "s1",
        intro: "Minh Quang khẳng định: 'Tôi từng làm ở studio, nhưng Thành đã khóa quyền truy cập của tôi.'",
        options: [
          {
            id: "s1q1",
            label: "Anh còn truy cập được máy chủ ảnh không?",
            response: "Tôi từng có quyền, nhưng mật khẩu đã bị đổi từ tuần trước.",
            revealNote: "Quang có kiến thức kỹ thuật nhưng quyền truy cập hiện tại bị hạn chế.",
          },
          {
            id: "s1q2",
            label: "Anh rời studio lúc nào?",
            response: "Khoảng 20:30. Tôi không quay lại sau đó.",
            revealNote: "Cần đối chiếu lời khai với nhật ký đăng nhập.",
          },
        ],
      },
      s2: {
        suspectId: "s2",
        intro: "Ngọc Lan tỏ ra khó chịu: 'Tôi không muốn dính dáng đến những bức ảnh cũ nữa.'",
        options: [
          {
            id: "s2q1",
            label: "Cô nhắn tin cho Thành lúc 21:00?",
            response: "Đúng. Tôi muốn anh ấy xóa ảnh riêng tư, nhưng anh ấy không trả lời.",
            revealNote: "Lan có mâu thuẫn cá nhân nhưng tin nhắn không chứng minh cô có mặt tại studio.",
          },
          {
            id: "s2q2",
            label: "Cô có biết bức ảnh cuối cùng?",
            response: "Tôi chỉ thấy ảnh sau khi cảnh sát hỏi. Tôi không biết nó được tạo ra thế nào.",
            revealNote: "Lan không thể giải thích nguồn gốc kỹ thuật của ảnh.",
          },
        ],
      },
      s3: {
        suspectId: "s3",
        intro: "Quốc Hải nói: 'Thành đang dùng chuyện dự án để ép tôi trả thêm tiền.'",
        options: [
          {
            id: "s3q1",
            label: "Ông có gặp Thành tối đó?",
            response: "Không. Tôi gặp khách hàng ở nhà hàng từ 20:30 đến 22:00.",
            revealNote: "Hải có động cơ kinh tế nhưng khai có lịch trình bên ngoài.",
          },
          {
            id: "s3q2",
            label: "Ông biết ai chỉnh sửa bộ ảnh?",
            response: "Studio có bộ phận hậu kỳ. Tôi chỉ duyệt sản phẩm cuối cùng.",
            revealNote: "Hải xác nhận bộ phận hậu kỳ có khả năng tạo ảnh giả.",
          },
        ],
      },
      s4: {
        suspectId: "s4",
        intro: "Mỹ Dung giữ giọng bình thản: 'Tôi làm việc ở nhà, không hề giữ dữ liệu của studio.'",
        options: [
          {
            id: "s4q1",
            label: "Cô có từng chỉnh sửa bức ảnh này?",
            response: "Tôi từng được yêu cầu chỉnh một ảnh cho dự án, nhưng tôi đã từ chối.",
            revealNote: "Lời khai phủ nhận mâu thuẫn với dữ liệu hậu kỳ cần kiểm tra.",
          },
          {
            id: "s4q2",
            label: "Cô còn bản sao dữ liệu studio không?",
            response: "Không. Tôi đã xóa mọi bản sao sau khi nghỉ việc.",
            revealNote: "Lời khai này có thể bị đối chiếu với tài khoản đăng nhập và lịch sử xuất file.",
          },
        ],
      },
    },

    board_rules: [
      {
        id: "r1",
        a: "e3",
        b: "e8",
        explanation: "Thời gian EXIF của ảnh không đáng tin cậy vì dữ liệu đã bị ghi đè.",
        unlockNote: "Dấu thời gian trên bức ảnh có thể là giả.",
        points: 15,
      },
      {
        id: "r2",
        a: "e8",
        b: "e9",
        explanation: "Metadata bị thay đổi và lịch sử xuất file chứng minh bức ảnh đã được xử lý sau đó.",
        unlockNote: "Bức ảnh được tạo lại sau thời điểm chụp gốc.",
        points: 20,
      },
      {
        id: "r3",
        a: "e9",
        b: "e10",
        explanation:
          "Lịch sử xuất ảnh và kết quả giám định chứng minh bức ảnh là sản phẩm chỉnh sửa, không phải ảnh chụp trực tiếp.",
        unlockNote: "Bức ảnh được sử dụng để tạo alibi giả.",
        points: 20,
      },
      {
        id: "r4",
        a: "e10",
        b: "e11",
        explanation: "Người có quyền sử dụng máy hậu kỳ và thực hiện thao tác tạo ảnh giả là Mỹ Dung.",
        unlockNote: "Đã xác định được người tạo ra bằng chứng giả.",
        points: 25,
      },
    ],

    timeline: [
      {
        id: "t1",
        label: "Ảnh gốc được chụp",
        time: "19:42",
        order: 1,
        detail: "Bức ảnh gốc được lưu vào máy chủ.",
      },
      {
        id: "t2",
        label: "Mỹ Dung đăng nhập máy hậu kỳ",
        time: "20:05",
        order: 2,
        detail: "Tài khoản hậu kỳ được sử dụng.",
      },
      {
        id: "t3",
        label: "Nạn nhân tử vong",
        time: "21:25",
        order: 3,
        detail: "Khoảng thời gian tử vong nằm trong kết luận pháp y.",
      },
      {
        id: "t4",
        label: "Bản ảnh giả được xuất",
        time: "21:52",
        order: 4,
        detail: "File FINAL_LAST.jpg được tạo.",
      },
      {
        id: "t5",
        label: "Bức ảnh được gửi qua email",
        time: "22:18",
        order: 5,
        detail: "Email tự động gửi ảnh từ tài khoản nạn nhân.",
      },
      {
        id: "t6",
        label: "Cảnh sát tiếp nhận thông tin",
        time: "22:30",
        order: 6,
        detail: "Bức ảnh được chuyển đến cơ quan điều tra.",
      },
    ],

    hints: [
      {
        id: "h1",
        level: 1,
        text: "Đừng tin vào thời gian hiển thị trên ảnh. Hãy kiểm tra xem file được tạo từ khi nào.",
        cost: 10,
        chapter: 1,
      },
      {
        id: "h2",
        level: 2,
        text: "Bức ảnh cuối cùng không phải ảnh chụp trực tiếp. Hãy so sánh ảnh gốc với ảnh cuối.",
        cost: 15,
        chapter: 3,
      },
      {
        id: "h3",
        level: 3,
        text: "Người tạo ra bức ảnh giả có quyền truy cập máy hậu kỳ và hiểu rõ quy trình chỉnh sửa.",
        cost: 20,
        chapter: 4,
      },
    ],

    verdict_rules: {
      culpritId: "s4",
      motiveKeywords: ["che giấu", "ảnh giả", "làm giả", "bằng chứng", "dự án", "sai phạm"],
      methodKeywords: ["đánh", "vật cứng", "chấn thương", "đầu", "tấn công"],
      requiredEvidenceIds: ["e3", "e8", "e9", "e10", "e11"],
      minEvidenceToPass: 3,
      acceptedCulpritIds: ["s4"],
    },

    solution: {
      culpritId: "s4",
      culpritName: "Trần Mỹ Dung",
      motive:
        "Mỹ Dung đã tham gia vào quá trình chỉnh sửa một bộ ảnh giả theo yêu cầu của dự án. Khi Đức Thành phát hiện sai phạm và chuẩn bị công bố sự thật, cô lo sợ mình sẽ trở thành người chịu trách nhiệm. Cô sát hại anh để ngăn việc công bố bằng chứng.",
      method:
        "Mỹ Dung tấn công Đức Thành bằng vật cứng trong studio, gây chấn thương vùng đầu dẫn đến tử vong. Sau đó cô sử dụng ảnh gốc cũ, chỉnh sửa khuôn mặt, đồng hồ và ánh sáng để tạo thành bức ảnh có vẻ như được chụp lúc 22:15. File được xuất lúc 21:52 và gửi đi tự động qua email.",
      summary:
        "Bức ảnh cuối cùng không phải ảnh chụp sau khi nạn nhân tử vong mà là ảnh ghép được tạo từ một hình ảnh cũ. Metadata bị chỉnh sửa nhằm tạo ra một mốc thời gian giả. Lịch sử máy chủ, dữ liệu hậu kỳ và tài khoản cá nhân đã liên kết quá trình tạo ảnh giả với Mỹ Dung.",
      keyContradictions: [
        "Thời gian EXIF không trùng với thời gian tạo file.",
        "Bức ảnh sử dụng hình ảnh gốc từ 19:42.",
        "Nạn nhân đã tử vong trước thời điểm bức ảnh được gửi.",
        "Tài khoản hậu kỳ của Mỹ Dung xuất hiện trong lịch sử chỉnh sửa.",
        "Lời khai Mỹ Dung phủ nhận việc giữ bản sao dữ liệu studio.",
      ],
      evidenceExplanations: [
        {
          evidenceId: "e3",
          explanation: "Bức ảnh là manh mối đầu tiên về việc tạo ra một mốc thời gian giả.",
        },
        {
          evidenceId: "e8",
          explanation: "Metadata đã bị ghi đè nên không thể dùng làm bằng chứng thời điểm chụp.",
        },
        {
          evidenceId: "e9",
          explanation: "File được xuất lúc 21:52, sau khoảng thời gian tử vong.",
        },
        {
          evidenceId: "e10",
          explanation: "Kết quả giám định xác nhận ảnh ghép từ dữ liệu cũ.",
        },
        {
          evidenceId: "e11",
          explanation: "Tài khoản cá nhân của Mỹ Dung được sử dụng để chỉnh sửa và xuất ảnh.",
        },
      ],
      timelineExplanation:
        "Ảnh gốc được tạo lúc 19:42. Sau khi án mạng xảy ra, Mỹ Dung chỉnh sửa ảnh, thay đổi metadata và xuất thành file mới lúc 21:52. Bức ảnh sau đó được gửi qua email lúc 22:18 để tạo ấn tượng rằng nạn nhân vẫn còn sống.",
    },

    scoring: {
      total: 100,
      evidence: 30,
      contradictions: 30,
      deduction: 15,
      verdict: 15,
      method: 10,
      hintPenaltyPerUse: 5,
    },
  }),
];

applyTestV2(DETECTIVE_SEED_CASES);
