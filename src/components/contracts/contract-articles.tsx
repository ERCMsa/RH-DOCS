import { Fragment, isValidElement, type ReactNode } from "react";
import type { Worker } from "@/lib/supabase-helpers";
import { dureeArabic } from "@/lib/contract-helpers";
import { D } from "@/components/contracts/contract-primitives";

export type ContractKind = "simple" | "baladna";

export interface ContractArticleContext {
  worker: Worker;
  data: Record<string, string>;
  /** Nombre total d'articles du contrat (15 ou 16 selon le type). */
  totalArticles: number;
}

interface ArticleDefinition {
  /** Identifiant stable (clé React et ordre de composition). */
  key: string;
  /** Titre arabe, sans numéro : le numéro est ajouté automatiquement. */
  title: string;
  /** Contenu de l'article. */
  render: (ctx: ContractArticleContext) => ReactNode;
}

/**
 * Tous les articles du contrat, définis une seule fois.
 * Pour modifier un article, il suffit d'éditer son `title` ou son `render`.
 */
export const CONTRACT_ARTICLES: Record<string, ArticleDefinition> = {
  objet: {
    key: "objet",
    title: "موضوع العقد",
    render: () => (
      <>
        يحدد هذا العقد القواعد والشروط التي بموجبها انعقدت علاقة العمل المحددة المدة بالتوقيت الكامل بين الطرفين.
      </>
    ),
  },

  but: {
    key: "but",
    title: "غاية العقد",
    render: ({ worker, data }) => (
      <>
        يوظف: السيد <D value={worker.full_name} /> بعقد محدد المدة بالتوقيت الكامل<br />
        في منصب : <D value={data.poste || worker.position} />
      </>
    ),
  },

  duree: {
    key: "duree",
    title: "مدة العقد و سببه.",
    render: ({ data }) => {
      const dureeMois = parseInt(data.duree_mois || "12", 10) || 12;
      return (
        <>
          طبقا لنص المادة 12 من قانون العمل 90-11 المعدل و المتمم بالامر 96-21 فان هذا العقد تم إبرامه بمدة محددة بالتوقيت الكامل وذالك لان تقوم بانجاز أشغال ذات مدة محددة على اساس القيام ببناء مستودعات ( اشغال مقاولاتية) منشئات معدنيـــــــة.<br />
          ولهذا السبب ابرم هذا العقد لمدة : {dureeArabic(dureeMois)}.<br />
          يبدأ هذا العقد من يوم <D value={data.date_debut} /> ينتهي هذا العقد يوم <D value={data.date_fin} />
        </>
      );
    },
  },

  essai: {
    key: "essai",
    title: "المدة التجريبية",
    render: ({ data }) => {
      const periodeEssai = data.periode_essai !== "false";
      const essaiSixMois = data.periode_essai_duree === "6";
      if (!periodeEssai) {
        return <>لا يخضع المعني لمدة تجريبية (وذلك لتجديد العقد)..</>;
      }
      return essaiSixMois ? (
        <>يخضع المعني لمدة تجريبية قدرها (06) ستة أشهر سارية المفعول ابتداءا من تاريخ ابرام العقد، وخلال الفترة التجريبية المحددة أعلاه يمكن لأي الطرفين فسخ هذا العقد وإنهاء علاقة العمل دون تعويض أو إشعار مسبق.</>
      ) : (
        <>يخضع المعني لمدة تجريبية قدرها (03) ثلاثة أشهر سارية المفعول ابتداءا من تاريخ ابرام العقد، وخلال الفترة التجريبية المحددة أعلاه يمكن لأي الطرفين فسخ هذا العقد وإنهاء علاقة العمل دون تعويض أو إشعار مسبق.</>
      );
    },
  },

    horaires: {
    key: "horaires",
    title: "مواقيت العمل",
    render: () => (
      <>
        يقوم الطرف الثاني بمهامه المنوطة إليه في المواقيت المحددة قانونا.<br />
        المدة القانونية للعمل أربعون (40) ساعة في الأسبوع .<br />
        تتوزع هذه الساعات على خمسة أيام كاملة .<br />
        يستفيد العامل بيومين راحة في الاسبوع – الخميس و الجمعة -<br />
        على العامل احترام مواقيت العمل و الانضباط.<br />
        في حالة الغياب؛ على العامل إخطار المستخدم في اليوم ذاته مبررا غيابه بشهادة طبية مؤشر عليها من طرف صندوق الضمان الاجتماعي أو أي وثيقة أخرى داعمة و إذا تعذر ذلك يرسل تبريره في ظرف 48 ساعة؛<br />
        و خلاف ذلك يتم أعذاره بواسطة رسالة مضمنة الوصول بالعنوان المصرح به من طرف العامل في (شهادة الإقامة) الموجودة بالملف و إذا لم يلتحق بالمنصب خلال 48 ساعة يتم ارسال اعذار ثاني واذ ظل غيابه مستمر و غير مبررخلال 48 ساعة بعد الاعذارالثاني يعتبر العامل متخليا على المنصب .
      </>
    ),
  },

  salaire: {
    key: "salaire",
    title: "الأجر",
    render: ({ data }) => (
      <>
        يتلقى المتعاقد مقابل العمل المنجز أجرا يتوافق مع شبكة الأجور المعمول بها في المؤسسة ٬ يقتطع من هذا الأجر المستحقات الجبائية و الضمان الاجتماعي طبقا للقوانين المعمول بها في هذا الشأن , ولا يمكن للعامل ان يطالب بما لم يتفق عليه الطرفين.<br />
        الاجر القاعدي : <D value={data.sal_base} /> دج، الاجر الصافي <D value={data.sal_net} /> دج.
      </>
    ),
  },

  congeAnnuel: {
    key: "congeAnnuel",
    title: "تعويض العطلة السنوية",
    render: () => (
      <>
        يستفيد الطرف الثاني ( العامل) من عطلة سنوية مدفوعة الأجر˛ من قبل الصندوق الوطني للعطل المدفوعة الأجر و البطالة الناجمة عن سوء الأحوال الجوية (CACOBATPH).<br />
        عملا بأحكام القانون 52 المكرر و 52 مكرر 1 من القانون 90/11.
      </>
    ),
  },

  secret: {
    key: "secret",
    title: "السر المهني",
    render: () => (
      <>
        يجب على الطرف الثاني ممارسة نشاطه المهني حسب قواعد المهنة ليبقى في خدمة صاحب العمل˛ و عليه أن يحفظ السر المهني أثناء و بعد فترة العقد ويمنع التصوير في الموقع.
      </>
    ),
  },

  engagements: {
    key: "engagements",
    title: "احترام الالتزامات",
    render: () => (
      <>
        يلتزم الطرفان المتعاقدان باحترام مضمون هذا العقد إلى جانب .<br />
        احترام النظام الداخلي.<br />
        احترام قواعد حفظ الصحة و الامن.<br />
        للعامل الحق في الحماية الاجتماعية لدى هيئات الضمان الاجتماعي.<br />
        و العمل في اي مكان يطلب منــــــــــــــــه .
      </>
    ),
  },

  finContrat: {
    key: "finContrat",
    title: "انتهاء العقد ( علاقة العمل)",
    render: () => (
      <>
        ينتهي هذا العقد لإحدى الحالات المنصوص عليها في المادة 66 من القانون 90/11 الخاص بعلاقة العمل.<br />
        وفي جميع الحالات الأخرى، يحتفظ العامل في هذا العقد بخيار إنهاء علاقة العمل، من خلال اتفاق متبادل صريح، مع مراعاة تقديم إشعار مدته ثلاثين (30) يومًا.
      </>
    ),
  },

  cessation: {
    key: "cessation",
    title: "حالة توقف النشاط",
    render: () => (
      <>
        في حالة توقف النشاط كليا أو جزئيا و بسبب إما التمويل أو التقلبات الجوية أو بسبب قوة قاهرة فان المؤسسة تتوقف عن دفع الراتب٬ و في حالة عدم استئناف النشاط بعد زوال تلك الأسباب فان العقد يفسخ حالا دون تعويض و دون إشعار مسبق.
      </>
    ),
  },

  droitsObligations: {
    key: "droitsObligations",
    title: "حقوق و واجبات المتعاقد",
    render: () => (
      <>
        تطبق على المتعاقد أحكام القانون 90/11 المؤرخ في 21/04/1990 المتعلق بعلاقات العمل المعدل و المتمم ˛ فيما يخص الحقوق و الواجبات .
      </>
    ),
  },

  litiges: {
    key: "litiges",
    title: "تسوية النزاعات",
    render: () => (
      <>
        كل نزاع يمكن أن يحدث بين طرفي هذا العقد بسبب تنفيذ أحكامه تتم تسويته بالتراضي بين الطرفين.<br />
        في حالة عدم التواصل إلى حل يستوجب إتباع إجراءات التسوية حسب أحكام القانون الداخلي و الإجراءات المحددة في التشريع و النظام الخاص و لا سيما المادة 4 من القانون 90/04 المؤرخ في 06/06/90) المعدل و المتمم.<br />
        و في حالة استنفاذ الاجراءات الداخلية لنزعات العمل الفردية داخل الهيئة يمكن للعامل حسب المادة 5 من القانون المذكور اعلاه اخطار مفتش العمل وفقا للإجراءات التي يحددها القانون.<br />
        محكمة الاختصاص محكمة خميس الخشنة ولاية بومرداس.
      </>
    ),
  },

  donneesPersonnelles: {
    key: "donneesPersonnelles",
    title: "بند موافقة صريحة بمعالجة البيانات الشخصية.",
    render: () => (
      <>
        أقرر بموافقتي على معالجة بياناتي الشخصية من قبل صاحب مؤسسة تركيب المنشأت المعدنية المسمات ERCMSA SALHI ADEL الكائن مقرها سيدي سالم 108 شمال رقم 02 أولاد موسى ولاية بومرداس، طبقا لمقتضيات القانون 18-07 المؤرخ في 10 جوان 2018 والمتعلق بحماية الأشخاص الطبيعين في مجال معالجة المعطيات ذات الطابع الشخصي.
      </>
    ),
  },

  entreeEnVigueur: {
    key: "entreeEnVigueur",
    title: "دخول العقد حيز التنفيذ",
    render: ({ totalArticles }) => (
      <>
        يدخل هذا العقد حيز التنفيذ بمجرد التوقيع عليه من الطرفين.<br />
        يوقع ويبصم العامل في الأول و يلي توقيعه عبارة " قرأ و صودق عليه"<br />
        - هذا العقد يحرر في(2) نسختين (يسلم نسخة من العقد لطرف الثاني و تحفظ نسخة في ملف العامل مع تأشير على صفحات ثلاثة للعقد و امضاء و بصمة الطرف الثاني على ادنى الصفحات الثلاث)<br />
        - تحتوي كل نسخة على أربعة صفحات .<br />
        - يتضمن العقد ({totalArticles}) {totalArticles === 17 ? "سبعة عشر" : "خمسة عشر"} مادة.
      </>
    ),
  },


  // baladna special article ****************************************
   /** Article supplémentaire, présent uniquement dans le contrat Baladna. */

      essaiBALADNA: {
    key: "essai",
    title: "المدة التجريبية",
    render: ({ data }) => {
      const periodeEssai = data.periode_essai !== "false";
      const essaiSixMois = data.periode_essai_duree === "6";
      if (!periodeEssai) {
        return <>لا يخضع المعني لمدة تجريبية (وذلك لتجديد العقد)..</>;
      }
      return essaiSixMois ? (
        <>يخضع المعني لمدة تجريبية قدرها (06)  أشهر سارية المفعول ابتداءا من تاريخ ابرام العقد، وخلال الفترة التجريبية المحددة أعلاه يمكن لأي الطرفين فسخ هذا العقد وإنهاء علاقة العمل دون تعويض أو إشعار مسبق.</>
      ) : (
        <>يخضع المعني لمدة تجريبية قدرها (06)  أشهر سارية المفعول ابتداءا من تاريخ ابرام العقد، وخلال الفترة التجريبية المحددة أعلاه يمكن لأي الطرفين فسخ هذا العقد وإنهاء علاقة العمل دون تعويض أو إشعار مسبق.</>
      );
    },
  },

    horairesADRAR: {
    key: "horairesADRAR",
    title: "مواقيت العمل",
    render: () => (
      <>
        يقوم الطرف الثاني بمهامه المنوطة إليه في المواقيت المحددة قانونا.<br />
        المدة القانونية للعمل 173.33 ساعة في في الشهر .<br />
        تتوزع هذه الساعات على 6 أيام في الأسبوع .<br />
        على العامل احترام مواقيت العمل و الانضباط.<br />
        في حالة الغياب؛ على العامل إخطار المستخدم في اليوم ذاته مبررا غيابه بشهادة طبية مؤشر عليها من طرف صندوق الضمان الاجتماعي أو أي وثيقة أخرى داعمة و إذا تعذر ذلك يرسل تبريره في ظرف 48 ساعة؛<br />
        و خلاف ذلك يتم أعذاره بواسطة رسالة مضمنة الوصول بالعنوان المصرح به من طرف العامل في (شهادة الإقامة) الموجودة بالملف و إذا لم يلتحق بالمنصب خلال 48 ساعة يتم ارسال اعذار ثاني واذ ظل غيابه مستمر و غير مبررخلال 48 ساعة بعد الاعذارالثاني يعتبر العامل متخليا على المنصب .
      </>
    ),
  },

    salaireADRAR: {
      key: "salaireADRAR",
      title: "الأجر",
      render: ({ data }) => (
        <>
          يتلقى المتعاقد مقابل العمل المنجز أجرا يتوافق مع شبكة الأجور المعمول بها في المؤسسة ٬ يقتطع من هذا الأجر المستحقات الجبائية و الضمان الاجتماعي طبقا للقوانين المعمول بها في هذا الشأن , ولا يمكن للعامل ان يطالب بما لم يتفق عليه الطرفين.<br />
          الاجر القاعدي : <D value={data.sal_base} /> .
        </>
      ),
    },

  baladna: {
    key: "baladna",
    title: "التعويضات",
    render: () => <>
      يمنح لفائدة العمال التابعين لمؤسسة ERCM SA، الذين يتم تعبئتهم وإيفادهم للعمل على مستوى ولاية أدرار، ثلاثة تعويضات مستقلة تتمثل في:<br />
      1-تعويض المنطقة الجغرافية.<br />
      2- تعويض العزلة والمبيت.<br />
      3- تعويض التنقل.<br />
      وذلك مقابل خصوصية الظروف الجغرافية والمهنية والمعيشية المرتبطة بالتواجد والعمل بالمنطقة الجنوبية، وظروف الإقامة بقاعدة الحياة، فضلاً عن أعباء التنقل الناتجة عن التكليف بالعمل على مستوى موقع المشروع، في إطار إنجاز مشروع «بلدنا» السيادي الجزائري–القطري المتكامل، لا سيما أشغال تركيب الهياكل المعدنية.<br />
      يُحدد المبلغ الشهري لكل تعويض حسب الفئة المهنية، طبقاً للقرار رقم 251/26 المؤرخ في 29 جانفي 2026.<br />
      يرتبط استحقاق التعويضات بالتكليف الفعلي للعامل بالعمل على مستوى موقع المشروع واستمرار الظروف التي تبرر منحها، ولا تُصرف خلال فترات الراحة التناوبية التي يغادر فيها العامل موقع المشروع وقاعدة الحياة.<br />
      وفي حالة عدم استكمال العامل شهراً كاملاً من الاستفادة لسبب غيابي  مبرر  المذكور في المادة 8 ادناه  ، يُحتسب كل تعويض بصورة مستقلة وتناسبية، على أساس  عدد ايام الشهر الموافق ، وفق المعادلة الآتية:<br />
      التعويض المستحق = (المبلغ الشهري للتعويض ÷  ايام الشهر الموافق )  × عدد أيام الاستفادة الفعلية<br />   
      </>,
  },
   /** Article supplémentaire, présent uniquement dans le contrat Baladna. */
  baladnaTRF: {
    key: "baladnaTRV",
    title: "العمل التناوبي  وحالات وقف التعويضات",
    render: () => <>
      يُعتمـــد لفائدة العمال المعبّئين لإنجاز الأشغال على مستوى مشروع «بلدنا» بولاية أدرار، نظام عمل تناوبي يقوم على أساس خمسة وأربعين (45) يوماً متتالية من العمل الفعلي والإقامة بموقع المشروع، مقابل خمسة عشر (15) يوماً متتالية من الراحة، وذلك وفقاً لبرنامج التناوب الذي تعدّه الإدارة بالتنسيق مع المسؤولين عن تسيير المشروع.<br />
      وتُحتسب فترة العمل ابتداءً من تاريخ الالتحاق الفعلي للعامل بموقع المشروع، فيما تبدأ فترة الراحة بعد استكمال مدة خمسة وأربعين (45) يوماً المقررة. وتُعدّ فترة الخمسة عشر (15) يوماً راحة تناوبية مقررة في إطار نظام العمل المعتمد، ومستقلة عن العطلة السنوية، ولا تُعتبر غياباً غير مبرر أو انقطاعاً عن العمل.<br />
      وتتولى مديرية الموارد البشرية، بالتنسيق مع رئيس المشروع، ضبط جداول التناوب وتحديد تواريخ المغادرة والعودة، بما يضمن استمرارية الأشغال وحسن تنظيم الموارد البشرية، مع مراعاة أحكام التشريع والتنظيم المعمول بهما.<br />
      •	أولاً: أحكام التوقف المبرر والاحتساب النسبي<br />
      1. التوقف بسبب عطلة مرضية أو غياب مبرر: تُعلِّق العطلة المرضية المثبتة بشهادة طبية قانونية، وكذا الغيابات المبررة المرخّص بها مسبقاً (كالعطل العائلية القانونية)، سريان فترة العمل التناوبي دون أن تُعدّ انقطاعاً عن العمل. وعند استئناف العامل لنشاطه، يُستكمل احتساب الأيام المتبقية لبلوغ خمسة وأربعين (45) يوماً من العمل الفعلي بالموقع قبل الاستفادة من فترة الراحة التناوبية.<br />
      2. الاحتساب النسبي للراحة التناوبية: في حال تعذّر استكمال مدة خمسة وأربعين (45) يوماً بسبب عارض صحي مبرر، أو بقرار من الإدارة العامة ، تُمنح للعامل راحة تناوبية تُحتسب بالتناسب مع عدد أيام العمل الفعلي المنجزة على أساس يوم واحد (01) من الراحة مقابل كل ثلاثة (03) أيام عمل فعلي، مع جبر الكسر وفق ما تحدده مصلحة الموارد البشرية.<br />
      •	ثانياً: الغياب غير المبرر<br />
      أثر الغياب غير المبرر: كل تغيّب عن موقع العمل أو مغادرة له دون إذن مسبق من الإدارة أو دون مبرر قانوني مقبول في الآجال المحددة، لا يُحتسب إطلاقاً ضمن مدة العمل التناوبي الفعلي، ويترتب عليه فوراً حـــذف  كل التعويضات المرتبطة بالموقع .<br />
      ثالثاً: حالات توقف صرف التعويضات<br />
      يتوقف صرف التعويضات المرتبطة بالعمل والإقامة بالموقع خلال الفترات التي ينتفي فيها سبب الاستفادة، ولا سيما في الحالات الآتية:<br />
      1-	انتهاء التكليف بالعمل على مستوى موقع المشروع بولاية أدرار.<br />
      2-	خلال فترة الراحة التناوبية المحددة بخمسة عشر (15) يوماً.<br />
      3-	خلال أيام التغيب أو التوقف عن العمل بالموقع بسسب  العطل المرضية، الغيابات المبررة قانونا.<br />
      4-	تحويل العامل إلى موقع عمل آخر لا تتوفر فيه شروط الاستفادة من التعويضات.<br />
      5-	انتهاء  او انهاء او فسخ علاقة العمل بالمؤسسة .<br />
      </>,
  },

};

/** Ordre des articles du contrat simple (15 articles). */
export const SIMPLE_ARTICLE_ORDER: string[] = [
  "objet",
  "but",
  "duree",
  "essai",
  "horaires",
  "salaire",
  "congeAnnuel",
  "secret",
  "engagements",
  "finContrat",
  "cessation",
  "droitsObligations",
  "litiges",
  "donneesPersonnelles",
  "entreeEnVigueur",
];

/** Ordre du contrat Baladna : l'article `baladna` s'insère après le salaire (16 articles). */
export const BALADNA_ARTICLE_ORDER: string[] = [
  "objet",
  "but",
  "duree",
  "essaiBALADNA",
  "horairesADRAR",
  "salaireADRAR",
  "baladna",
  "baladnaTRF",
  "congeAnnuel",
  "secret",
  "engagements",
  "finContrat",
  "cessation",
  "droitsObligations",
  "litiges",
  "donneesPersonnelles",
  "entreeEnVigueur",
];

export function articleOrder(kind: ContractKind): string[] {
  return kind === "baladna" ? BALADNA_ARTICLE_ORDER : SIMPLE_ARTICLE_ORDER;
}

interface ArticleBlock {
  key: string;
  content: ReactNode;
}

/**
 * Découpe le contenu d'un article à chaque `<br />` (donc à chaque paragraphe)
 * pour que la pagination puisse remplir les pages sans laisser de grand vide :
 * seul le dernier paragraphe peut être repoussé sur la page suivante.
 */
function splitAtLineBreaks(node: ReactNode): ReactNode[][] {
  const groups: ReactNode[][] = [[]];

  const push = (child: ReactNode) => {
    groups[groups.length - 1].push(child);
  };

  const visit = (child: ReactNode): void => {
    if (child === null || child === undefined || typeof child === "boolean") return;
    if (Array.isArray(child)) {
      child.forEach(visit);
      return;
    }
    if (isValidElement(child)) {
      if (child.type === "br") {
        groups.push([]);
        return;
      }
      if (child.type === Fragment) {
        visit((child.props as { children?: ReactNode }).children);
        return;
      }
      // Élément inline (par exemple <D />) : conservé tel quel.
      push(child);
      return;
    }
    push(child);
  };

  visit(node);
  return groups.filter((group) => group.length > 0);
}

/** Construit les blocs d'articles prêts à être paginés. */
export function buildArticleBlocks(
  kind: ContractKind,
  ctx: Omit<ContractArticleContext, "totalArticles">,
): ArticleBlock[] {
  const order = articleOrder(kind);
  const fullCtx: ContractArticleContext = { ...ctx, totalArticles: order.length };

  return order.flatMap<ArticleBlock>((key, index) => {
    const article = CONTRACT_ARTICLES[key];
    if (!article) return [{ key, content: null }];

    const paragraphs = splitAtLineBreaks(article.render(fullCtx));

    return paragraphs.map((paragraph, paragraphIndex) => ({
      key: paragraphIndex === 0 ? key : `${key}-${paragraphIndex}`,
      content: (
        <div style={{ marginBottom: paragraphIndex === paragraphs.length - 1 ? 6 : 0 }}>
          {paragraphIndex === 0 && (
            <span style={{ fontWeight: "bold", fontSize: "14pt", textDecoration: "underline", marginBottom: 2, display: "block" }}>
              المادة {String(index + 1).padStart(2, "0")}: {article.title}
            </span>
          )}
          <div style={{ fontSize: "12pt" }}>{paragraph}</div>
        </div>
      ),
    }));
  });
}
