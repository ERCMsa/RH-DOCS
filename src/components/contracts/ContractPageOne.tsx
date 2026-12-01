import type { Worker } from "@/lib/supabase-helpers";
import { DEFAULT_SS_NUMBER, identityDocIntro } from "@/lib/contract-helpers";
import { D } from "@/components/contracts/contract-primitives";

interface Props {
  worker: Worker;
  data: Record<string, string>;
  logoDataUrl?: string;
}

/**
 * Première page du contrat : en-tête, préambule légal et identification des parties.
 * Toujours en arabe.
 */
export default function ContractPageOne({ worker, data, logoDataUrl }: Props) {
  const ssEmployeur = data.num_ss_employeur?.trim() || DEFAULT_SS_NUMBER;

  const pageStyle: React.CSSProperties = {
    width: "210mm",
    minHeight: "297mm",
    background: "white",
    padding: "5mm",
    paddingTop: "0mm",
    fontFamily: "'Amiri', 'Times New Roman', serif",
    color: "black",
    lineHeight: 1.6,
    direction: "rtl",
    textAlign: "justify",
    fontSize: "12pt",
    boxShadow: "0 0 15px rgba(0,0,0,0.15)",
    margin: "0 auto",
    position: "relative",
  };

  const pageNumberStyle: React.CSSProperties = {
    position: "absolute",
    bottom: "1mm",
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: "9pt",
    lineHeight: 1,
  };

  return (
    <div className="a4-sheet" style={pageStyle}>
      {/* Logo */}
      {logoDataUrl && (
        <div style={{ textAlign: "center", marginBottom: 8 }}>
          <img src={logoDataUrl} alt="Logo" style={{ maxHeight: 80, display: "block", margin: "0 auto" }} />
        </div>
      )}

      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: 20, borderBottom: "2px solid black", paddingBottom: 8 }}>
        <p style={{ margin: 0, fontSize: "11pt" }}>Etude réalisation construction métallique salhi adel</p>
        <p style={{ fontWeight: "bold", fontSize: "20pt", margin: "10px 0", textDecoration: "underline" }}>
          عقد عمل لمدة محددة
        </p>
        <p style={{ fontSize: "12pt", fontWeight: "bold" }}>
          رقم: <D value={data.num_contrat} />/
        </p>
      </div>

      {/* Préambule */}
      <div style={{ fontSize: "11pt", marginBottom: 8, lineHeight: 1.4 }}>
        <p style={{ margin: "2px 0" }}>بمقتضى القانون رقم 90/11 المؤرخ في 21/04/90 المتعلق بعلاقات العمل المتمم و المعدل.</p>
        <p style={{ margin: "2px 0" }}>بمقتضى القانون رقم 91/29 المؤرخ في 21/12/91 المعدل و المتمم للقانون 90/11 المذكور أعلاه.</p>
        <p style={{ margin: "2px 0" }}>بمقتضى الأمر رقم 96/21 المؤرخ في 09/06/96 المعدل و المتمم للقانون 90/11 المذكور أعلاه.</p>
        <p style={{ margin: "2px 0" }}>بمقتضى الأمر رقم 90/04 المؤرخ في 06/04/90 المتعلق بتسوية النزاعات الفردية المعدل و المتمم بالأمر رقم 91/28 المؤرخ في21/12/91 .</p>
        <p style={{ margin: "2px 0" }}>بمقتضى الامر 97-03 المؤرخ في 11 يناير سنة 1997 يحدد المدة القانونية للعمل.</p>
        <p style={{ margin: "2px 0" }}>بمقتضى المرسوم التنفيذي رقم 59-15 المـؤرخ في 18 ربــيع الــثـاني عام 1436 المـوافـق 8 فبـرايـر سـنة 2015 الــذي يحدد العناصر المكونة للأجر الوطني الأدنى المضمون.</p>
        <p style={{ margin: "2px 0" }}>بمقتضى المرسوم التنـفيذي رقم 15 -177- المؤرخ في 19 رمـضان عام 1436 الموافق 6 يــولـــيــو ســنــة 2015 الذي يــتــمـم المرسوم الــتـنــفــيــذي رقم 59-15 المذكور اعلاه.</p>
        <p style={{ margin: "2px 0" }}>بمقتضى المرسوم الرئاسي رقم 26-01 المؤرخ في 18 رجب عام 1447 الموافق 07 جانفي سنة 2026، الذي يحدد الأجر الوطني الأدنى المضمون.</p>
        <p style={{ margin: "2px 0" }}>بمقتضى المرسوم التنفيذي 63-278 المؤرخ في 26 يوليو 1963 الذي يحدد قائمة الاعياد الرسمية المعدل و المتمم بالقانون رقم 18-12 ا المرخ في 2 يوليو سنة 2018 المعدل و المتمم بالقانون 23/10 المؤرخ 26 يونيو 2023.</p>
        <p style={{ margin: "2px 0" }}>بمقتضى القانون 23-08 الموافق ل 21 يونيو 2023 يتعلق بالوقاية من النزعات الجماعية للعمل وتسويتها و ممارسة حق الاضراب.</p>
        <p style={{ margin: "2px 0" }}>بمقتضى القيد في المركز الوطني لسجل التجاري لولاية بومرداس شخص طبيعي " صالحي عادل" رقم 17 أ 3674152-00/35 بتاريخ 08/03/2022.</p>
        <p style={{ margin: "2px 0" }}>بمقتضى المقرر رقم 259 المؤرخ ب 29/11/2026 الذي يتضمن تعيين حمري وليد كمدير الإدارة العامة </p>
        <p style={{ margin: "2px 0" }}>بمقتضى المقرر رقم 260 المؤرخ ب 30-11-2026 الذي يتضمن التفويض بالامضاء  في عقود العمل محددة المدة الاقل او المساوية لسنة واحدة .</p>
      
      </div>

      <div style={{ textAlign: "center", margin: "8px 0", fontWeight: "bold", fontSize: "16pt", textDecoration: "underline" }}>
        أبـــــــــرم هذا العقــــــــــــــــــــــد ما بين
      </div>

      {/* Employeur */}
      <div style={{ margin: "10px 0", backgroundColor: "#f9f9f9", padding: 15, border: "1px dashed #aaa", fontSize: "12pt" }}>
        <span style={{ fontWeight: "bold", textDecoration: "underline", marginBottom: 5, display: "block" }}>
          من جهـــــــــة:
        </span>
        السيد : <strong>صالحي عادل</strong> صاحب مؤسسة دراسة و تركيب المنشئات المعدنية المسماة <strong>ERCMSA</strong> الكائن مقرها سيدي سالم شمال مجموعة 108 قسم رقم 2 اولاد موسى بومرداس.<br />
        الهاتف: 0550575833 . الإمايل : ercmsalhi.com@gmail.com<br />
        رقم الضمان الإجتماعي للمستخدم : <D value={ssEmployeur} />
      </div>

      {/* Travailleur */}
      <div style={{ margin: "10px 0", backgroundColor: "#f9f9f9", padding: 15, border: "1px dashed #aaa", fontSize: "12pt" }}>
        <span style={{ fontWeight: "bold", textDecoration: "underline", marginBottom: 5, display: "block" }}>
          من جهــــــــة اخرى:
        </span>
        و السيد <D value={worker.full_name} /><br />
        المولود في: <D value={data.date_nais || worker.date_naissance} /> بـ : <D value={data.lieu_nais || worker.lieu_naissance} /> ولاية <D value={data.wilaya_nais} /><br />
        {identityDocIntro(data.type_piece_identite, "ar")} <D value={data.cni} /> الصادرة في <D value={data.date_cni} /> عن بلدية: <D value={data.commune_cni} /> ولاية <D value={data.wilaya_cni} /><br />
        الساكن بـ <D value={data.adresse || worker.address} /> ولاية <D value={data.wilaya_adr} /><br />
        طبقا لبطاقة الاقامة المؤرخة في: <D value={data.date_res} /><br />
        الهاتف : <D value={data.tel || worker.phone} /> الإمايل : <D value={data.email} />
      </div>
      <div style={pageNumberStyle}>1</div>
    </div>
  );
}
