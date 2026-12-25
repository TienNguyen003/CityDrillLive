// Tá»° SINH bá»Ÿi scripts/generate-heritage.mjs - khĂ´ng sá»­a tay.
import haNoi from "./ha-noi.json" with { type: "json" };
import haiPhong from "./hai-phong.json" with { type: "json" };
import quangNinh from "./quang-ninh.json" with { type: "json" };
import haiDuong from "./hai-duong.json" with { type: "json" };
import bacNinh from "./bac-ninh.json" with { type: "json" };
import hungYen from "./hung-yen.json" with { type: "json" };
import thaiBinh from "./thai-binh.json" with { type: "json" };
import namDinh from "./nam-dinh.json" with { type: "json" };
import haNam from "./ha-nam.json" with { type: "json" };
import ninhBinh from "./ninh-binh.json" with { type: "json" };
import vinhPhuc from "./vinh-phuc.json" with { type: "json" };
import bacGiang from "./bac-giang.json" with { type: "json" };
import thaiNguyen from "./thai-nguyen.json" with { type: "json" };
import phuTho from "./phu-tho.json" with { type: "json" };
import tuyenQuang from "./tuyen-quang.json" with { type: "json" };
import yenBai from "./yen-bai.json" with { type: "json" };
import laoCai from "./lao-cai.json" with { type: "json" };
import laiChau from "./lai-chau.json" with { type: "json" };
import dienBien from "./dien-bien.json" with { type: "json" };
import sonLa from "./son-la.json" with { type: "json" };
import hoaBinh from "./hoa-binh.json" with { type: "json" };
import haGiang from "./ha-giang.json" with { type: "json" };
import caoBang from "./cao-bang.json" with { type: "json" };
import bacKan from "./bac-kan.json" with { type: "json" };
import langSon from "./lang-son.json" with { type: "json" };
import thanhHoa from "./thanh-hoa.json" with { type: "json" };
import ngheAn from "./nghe-an.json" with { type: "json" };
import haTinh from "./ha-tinh.json" with { type: "json" };
import quangBinh from "./quang-binh.json" with { type: "json" };
import quangTri from "./quang-tri.json" with { type: "json" };
import thuaThienHue from "./thua-thien-hue.json" with { type: "json" };
import daNang from "./da-nang.json" with { type: "json" };
import quangNam from "./quang-nam.json" with { type: "json" };
import quangNgai from "./quang-ngai.json" with { type: "json" };
import binhDinh from "./binh-dinh.json" with { type: "json" };
import phuYen from "./phu-yen.json" with { type: "json" };
import khanhHoa from "./khanh-hoa.json" with { type: "json" };
import ninhThuan from "./ninh-thuan.json" with { type: "json" };
import binhThuan from "./binh-thuan.json" with { type: "json" };
import konTum from "./kon-tum.json" with { type: "json" };
import giaLai from "./gia-lai.json" with { type: "json" };
import dakLak from "./dak-lak.json" with { type: "json" };
import dakNong from "./dak-nong.json" with { type: "json" };
import lamDong from "./lam-dong.json" with { type: "json" };
import hoChiMinh from "./ho-chi-minh.json" with { type: "json" };
import baRiaVungTau from "./ba-ria-vung-tau.json" with { type: "json" };
import binhDuong from "./binh-duong.json" with { type: "json" };
import binhPhuoc from "./binh-phuoc.json" with { type: "json" };
import tayNinh from "./tay-ninh.json" with { type: "json" };
import dongNai from "./dong-nai.json" with { type: "json" };
import longAn from "./long-an.json" with { type: "json" };
import dongThap from "./dong-thap.json" with { type: "json" };
import tienGiang from "./tien-giang.json" with { type: "json" };
import anGiang from "./an-giang.json" with { type: "json" };
import benTre from "./ben-tre.json" with { type: "json" };
import vinhLong from "./vinh-long.json" with { type: "json" };
import traVinh from "./tra-vinh.json" with { type: "json" };
import hauGiang from "./hau-giang.json" with { type: "json" };
import kienGiang from "./kien-giang.json" with { type: "json" };
import socTrang from "./soc-trang.json" with { type: "json" };
import bacLieu from "./bac-lieu.json" with { type: "json" };
import caMau from "./ca-mau.json" with { type: "json" };
import canTho from "./can-tho.json" with { type: "json" };

export const HERITAGE_REGISTRY: Record<string, unknown> = {
  "ha-noi": haNoi,
  "hai-phong": haiPhong,
  "quang-ninh": quangNinh,
  "hai-duong": haiDuong,
  "bac-ninh": bacNinh,
  "hung-yen": hungYen,
  "thai-binh": thaiBinh,
  "nam-dinh": namDinh,
  "ha-nam": haNam,
  "ninh-binh": ninhBinh,
  "vinh-phuc": vinhPhuc,
  "bac-giang": bacGiang,
  "thai-nguyen": thaiNguyen,
  "phu-tho": phuTho,
  "tuyen-quang": tuyenQuang,
  "yen-bai": yenBai,
  "lao-cai": laoCai,
  "lai-chau": laiChau,
  "dien-bien": dienBien,
  "son-la": sonLa,
  "hoa-binh": hoaBinh,
  "ha-giang": haGiang,
  "cao-bang": caoBang,
  "bac-kan": bacKan,
  "lang-son": langSon,
  "thanh-hoa": thanhHoa,
  "nghe-an": ngheAn,
  "ha-tinh": haTinh,
  "quang-binh": quangBinh,
  "quang-tri": quangTri,
  "thua-thien-hue": thuaThienHue,
  "da-nang": daNang,
  "quang-nam": quangNam,
  "quang-ngai": quangNgai,
  "binh-dinh": binhDinh,
  "phu-yen": phuYen,
  "khanh-hoa": khanhHoa,
  "ninh-thuan": ninhThuan,
  "binh-thuan": binhThuan,
  "kon-tum": konTum,
  "gia-lai": giaLai,
  "dak-lak": dakLak,
  "dak-nong": dakNong,
  "lam-dong": lamDong,
  "ho-chi-minh": hoChiMinh,
  "ba-ria-vung-tau": baRiaVungTau,
  "binh-duong": binhDuong,
  "binh-phuoc": binhPhuoc,
  "tay-ninh": tayNinh,
  "dong-nai": dongNai,
  "long-an": longAn,
  "dong-thap": dongThap,
  "tien-giang": tienGiang,
  "an-giang": anGiang,
  "ben-tre": benTre,
  "vinh-long": vinhLong,
  "tra-vinh": traVinh,
  "hau-giang": hauGiang,
  "kien-giang": kienGiang,
  "soc-trang": socTrang,
  "bac-lieu": bacLieu,
  "ca-mau": caMau,
  "can-tho": canTho,
};

