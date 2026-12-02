import { DateInput } from "@/components/ui/date-input";
import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getWorkers, createDocumentWithReference, updateDocument, createWorker, updateWorker, previewNextReference, syncAbsencesForDocument, DOCUMENT_TYPES } from "@/lib/supabase-helpers";
import { supabase } from "@/integrations/supabase/client";
import { exportToPdf } from "@/lib/pdf-export";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import WorkerAutocomplete from "@/components/WorkerAutocomplete";
import { Download, Save, Printer, Plus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import DocumentPreview from "@/components/DocumentPreview";
import SimpleContract from "@/components/SimpleContract";
import BaladnaContract from "@/components/BaladnaContract";
import AvenantPreview, { AvenantData, EMPTY_AVENANT } from "@/components/AvenantPreview";
import { WILAYAS_DATA, getCommunesByWilaya } from "@/data/wilayas";
import { DUREE_OPTIONS, dureeArabicLabel, computeContractEnd, DEFAULT_SS_NUMBER, BALADNA_SS_NUMBER, DEFAULT_IDENTITY_DOC_TYPE, SS_NUMBER_PATTERN, SS_NUMBER_OPTIONS, IDENTITY_DOC_OPTIONS, isContractDocType } from "@/lib/contract-helpers";
import { expandAbsenceDays } from "@/lib/absence-days";
import defaultLogo from "@/assets/logo-ercm.png";
import Forbidden from "@/pages/Forbidden";

type DocType = keyof typeof DOCUMENT_TYPES;

const todayStr = () => new Date().toISOString().slice(0, 10);
const nowTime = () => new Date().toTimeString().slice(0, 5);

const getDefaultValues = (docType: DocType): Record<string, string> => {
  const year = new Date().getFullYear();
  switch (docType) {
    case "contract":
    case "baladna_contract": {
      return {
        num_contrat: `001/${year}`,
        date_debut: todayStr(),
        duree_mois: "12",
        date_fin: computeContractEnd(todayStr(), 12),
        date_sign: todayStr(),
        lieu_sign: "أولاد موسى",
        periode_essai: "true",
        periode_essai_duree: "3",
        sexe: "Masculin",
        // Le contrat Baladna utilise un N° de sécurité sociale employeur figé.
        num_ss_employeur: docType === "baladna_contract" ? BALADNA_SS_NUMBER : DEFAULT_SS_NUMBER,
        type_piece_identite: DEFAULT_IDENTITY_DOC_TYPE,
      };
    }
    case "bon_sortie":
      return { sortie_date: todayStr(), sortie_time: nowTime() };
    case "bon_entree":
      return { entree_date: todayStr(), entree_time: nowTime() };
    case "autorisation_absence":
      return { absence_mode: "single", absence_date: todayStr(), absence_end_date: "", reason: "" };
    case "avertissement":
      return { avert_date: todayStr(), infraction_date: todayStr() };
    default:
      return {};
  }
};

const formFieldsByType: Record<DocType, { key: string; label: string; type?: string; placeholder?: string }[]> = {
  contract: [], // handled separately
  baladna_contract: [], // handled separately (même formulaire que le contrat)
  bon_sortie: [
    { key: "sortie_date", label: "Date de sortie", type: "date" },
    { key: "sortie_time", label: "Heure de sortie", type: "time" },
    { key: "reason", label: "Motif de sortie", placeholder: "Ex: Rendez-vous médical" },
  ],
  bon_entree: [
    { key: "entree_date", label: "Date d'entrée", type: "date" },
    { key: "entree_time", label: "Heure d'entrée", type: "time" },
    { key: "reason", label: "Motif d'entrée", placeholder: "Ex: Retour de mission" },
  ],
  autorisation_absence: [],
  avertissement: [
    { key: "avert_date", label: "Date de l'avertissement", type: "date" },
    { key: "infraction", label: "Nature de l'infraction", placeholder: "Ex: Retard répété" },
    { key: "infraction_date", label: "Date de l'infraction", type: "date" },
    { key: "details", label: "Détails de l'infraction", type: "textarea", placeholder: "Décrivez l'infraction en détail..." },
    { key: "sanctions", label: "Sanctions prévues", placeholder: "Ex: Mise en garde" },
  ],
};

function WilayaSelect({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div>
      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-11"><SelectValue placeholder="--- إختر ولاية ---" /></SelectTrigger>
        <SelectContent className="max-h-60">
          {WILAYAS_DATA.map((w) => (
            <SelectItem key={w.code} value={w.nom_ar}>{w.code} - {w.nom_ar} ({w.nom_fr})</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function CommuneSelect({ wilayaAr, value, onChange, label }: { wilayaAr: string; value: string; onChange: (v: string) => void; label: string }) {
  const communes = useMemo(() => getCommunesByWilaya(wilayaAr), [wilayaAr]);
  return (
    <div>
      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">{label}</Label>
      <Select value={value} onValueChange={onChange} disabled={!wilayaAr}>
        <SelectTrigger className="h-11"><SelectValue placeholder="--- إختر بلدية ---" /></SelectTrigger>
        <SelectContent className="max-h-60">
          {communes.map((c) => (
            <SelectItem key={c} value={c}>{c}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function SectionHeader({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-muted/50 border-r-4 border-destructive px-3 py-2 font-bold text-sm text-foreground">
      {children}
    </div>
  );
}

function ContractForm({ formData, setFormData, worker, isBaladna }: {
  formData: Record<string, string>;
  setFormData: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  worker: any;
  isBaladna: boolean;
}) {
  const set = (key: string) => (val: string) => setFormData(p => ({ ...p, [key]: val }));
  const inp = (key: string, label: string, opts?: { type?: string; placeholder?: string }) => (
    <div>
      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">{label}</Label>
      {opts?.type === "date" ? (
        <DateInput
          value={formData[key] ?? ""}
          onChange={(e) => set(key)(e.target.value)}
          className="h-11"
        />
      ) : (
        <Input
          type={opts?.type ?? "text"}
          value={formData[key] ?? ""}
          onChange={(e) => set(key)(e.target.value)}
          placeholder={opts?.placeholder}
          className="h-11"
        />
      )}
    </div>
  );

  // Auto-fill from worker data: refill every time the selected employee
  // changes. Previously `p.field || worker.field` kept the first employee's
  // values when switching to another employee, so the second employee's data
  // never appeared in the form.
  useEffect(() => {
    if (worker) {
      setFormData(p => ({
        ...p,
        date_nais: worker.date_naissance ?? "",
        lieu_nais: worker.lieu_naissance ?? "",
        adresse: worker.address ?? "",
        tel: worker.phone ?? "",
        poste: worker.position ?? "",
        cni: worker.cin ?? "",
      }));
    }
  }, [worker?.id]);

  // Auto-calculate end date when start date or duration changes
  useEffect(() => {
    const m = parseInt(formData.duree_mois || "12", 10) || 12;
    if (formData.date_debut) {
      const end = computeContractEnd(formData.date_debut, m);
      setFormData(p => (p.date_fin === end ? p : { ...p, date_fin: end }));
    }
  }, [formData.date_debut, formData.duree_mois]);

  return (
    <div className="space-y-4">
      <SectionHeader>1. معلومات العقد (Informations Contrat)</SectionHeader>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

        <div>
          <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">مدة العقد (Durée)</Label>
          <Select value={formData.duree_mois ?? "12"} onValueChange={set("duree_mois")}>
            <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
            <SelectContent>
              {DUREE_OPTIONS.map((m) => (
                <SelectItem key={m} value={String(m)}>{dureeArabicLabel(m)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {inp("date_debut", "تاريخ بداية العقد (Date Début)", { type: "date" })}
        {inp("date_fin", "تاريخ نهاية العقد (Date Fin)", { type: "date" })}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {inp("poste", "المنصب (Poste)", { placeholder: "المنصب" })}
        {inp("lieu_sign", "مكان التحرير (Lieu de signature)", { placeholder: "أولاد موسى" })}
        {inp("date_sign", "تاريخ التحرير (Date de signature)", { type: "date" })}
      </div>
      <div className="p-3 border border-input rounded-md bg-muted/30 space-y-3">
        <label className="flex items-center gap-3 cursor-pointer hover:bg-accent/30 transition-colors">
          <Checkbox
            checked={formData.periode_essai !== "false"}
            onCheckedChange={(v) => set("periode_essai")(v ? "true" : "false")}
          />
          <span className="font-semibold text-sm">
            تطبيق المدة التجريبية — Appliquer la période d'essai
          </span>
        </label>
        {formData.periode_essai !== "false" && (
          <div className="flex items-center gap-6 ps-8">
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={(formData.periode_essai_duree ?? "3") === "3"}
                onCheckedChange={(v) => v && set("periode_essai_duree")("3")}
              />
              <span className="text-sm font-medium">3 أشهر — 3 mois</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                checked={formData.periode_essai_duree === "6"}
                onCheckedChange={(v) => v && set("periode_essai_duree")("6")}
              />
              <span className="text-sm font-medium">6 أشهر — 6 mois</span>
            </label>
          </div>
        )}
      </div>

      {/* Le N° SS employeur du contrat Baladna est figé côté code : le bloc
          n'est pas affiché dans le formulaire Baladna. */}
      {!isBaladna && (
        <>
          <SectionHeader>معلومات المستخدم (Informations Employeur)</SectionHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">
                رقم الضمان الإجتماعي للمستخدم (N° Sécurité Sociale Employeur)
              </Label>
              <div className="flex flex-col sm:flex-row gap-2">
                <Select
                  value={(SS_NUMBER_OPTIONS as readonly string[]).includes(formData.num_ss_employeur ?? "") ? formData.num_ss_employeur : "__custom"}
                  onValueChange={(v) => {
                    if (v !== "__custom") set("num_ss_employeur")(v);
                  }}
                >
                  <SelectTrigger className="h-11 sm:w-56"><SelectValue placeholder="اختر رقما" /></SelectTrigger>
                  <SelectContent>
                    {SS_NUMBER_OPTIONS.map((n) => (
                      <SelectItem key={n} value={n}>{n}</SelectItem>
                    ))}
                    <SelectItem value="__custom">رقم آخر (إدخال يدوي)</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  value={formData.num_ss_employeur ?? ""}
                  onChange={(e) => set("num_ss_employeur")(e.target.value.replace(/\D/g, ""))}
                  placeholder="أدخل رقم الضمان الإجتماعي"
                  inputMode="numeric"
                  className="h-11 flex-1"
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                القيم المقترحة: {SS_NUMBER_OPTIONS.join(" / ")} — يمكن تعديل الرقم يدويا.
              </p>
            </div>
          </div>
        </>
      )}

      <SectionHeader>2. معلومات العامل (Informations Salarié)</SectionHeader>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {inp("date_nais", "تاريخ الميلاد (Date Naissance)", { type: "date" })}
        <WilayaSelect label="ولاية الميلاد (Wilaya Naissance)" value={formData.wilaya_nais ?? ""} onChange={set("wilaya_nais")} />
        <CommuneSelect label="مكان الميلاد (Lieu Naissance)" wilayaAr={formData.wilaya_nais ?? ""} value={formData.lieu_nais ?? ""} onChange={set("lieu_nais")} />
      </div>

      <div>
        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">
          رقم ب.ت.و (N° CNI Biométrique) — نوع الوثيقة
        </Label>
        <RadioGroup
          value={formData.type_piece_identite ?? DEFAULT_IDENTITY_DOC_TYPE}
          onValueChange={set("type_piece_identite")}
          className="flex flex-wrap gap-4"
        >
          {IDENTITY_DOC_OPTIONS.map((option) => (
            <div key={option.value} className="flex items-center gap-2">
              <RadioGroupItem value={option.value} id={`identity-doc-${option.value}`} />
              <Label htmlFor={`identity-doc-${option.value}`} className="text-sm font-medium mb-0 cursor-pointer">
                {option.ar} — {option.fr}
              </Label>
            </div>
          ))}
        </RadioGroup>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {inp("cni", "رقم ب.ت.و (N° CNI Biométrique)")}
        {inp("date_cni", "تاريخ الصدور (Date Délivrance)", { type: "date" })}
        <WilayaSelect label="ولاية الإصدار (Wilaya CNI)" value={formData.wilaya_cni ?? ""} onChange={set("wilaya_cni")} />
        <CommuneSelect label="بلدية الإصدار (Commune CNI)" wilayaAr={formData.wilaya_cni ?? ""} value={formData.commune_cni ?? ""} onChange={set("commune_cni")} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {inp("adresse", "العنوان (Adresse)")}
        <WilayaSelect label="ولاية الإقامة (Wilaya Adresse)" value={formData.wilaya_adr ?? ""} onChange={set("wilaya_adr")} />
        {inp("date_res", "تاريخ بطاقة الإقامة (Date Cert. Résidence)", { type: "date" })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {inp("tel", "الهاتف (Téléphone)")}
        {inp("email", "الإيميل (Email)")}
      </div>




      <SectionHeader>3. الأجر (Salaire)</SectionHeader>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {inp("sal_base", "الأجر القاعدي (Salaire de base - DA)")}
        {/* Le contrat Baladna ne comporte pas de salaire net dans le document. */}
        {!isBaladna && inp("sal_net", "الأجر الصافي (Salaire Net - DA)")}
      </div>
    </div>
  );
}

export default function GenerateDocument() {
  const { type, id: editId } = useParams<{ type: string; id?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { visibleDepartments, isGlobalScope, canDocument } = useAuth();
  const routeType = type as DocType;
  const isBonSection = routeType === "bon_sortie" || routeType === "bon_entree" || routeType === "autorisation_absence";
  const isContractSection = routeType === "contract" || routeType === "baladna_contract";
  const isEdit = !!editId;

  const [bonType, setBonType] = useState<DocType>(routeType);
  const [contractType, setContractType] = useState<DocType>(routeType);
  const docType = isBonSection ? bonType : isContractSection ? contractType : routeType;

  const [workerId, setWorkerId] = useState("");
  const [formData, setFormData] = useState<Record<string, string>>(() => getDefaultValues(routeType));

  const switchBonType = (next: DocType) => {
    setBonType(next);
    setFormData(getDefaultValues(next));
  };

  // Contrat simple et contrat Baladna partagent exactement le même formulaire :
  // on conserve les saisies lors du changement d'onglet.
  const switchContractType = (next: DocType) => {
    setContractType(next);
    // Le contrat Baladna n'a ni avenant ni salaire net paramétrable.
    if (next === "baladna_contract") setShowAvenant(false);
  };

  // Reset local state when navigating between document types (avoids showing
  // the previous document's fields, e.g. contract data inside "Bon de sortie").
  useEffect(() => {
    setBonType(routeType);
    setContractType(routeType);
    if (!isEdit) {
      setFormData(getDefaultValues(routeType));
      setWorkerId("");
      setInlineWorkerName("");
      setShowAvenant(false);
      setAvenant({ ...EMPTY_AVENANT });
    }
  }, [routeType, isEdit]);

  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>(defaultLogo);
  const [showAvenant, setShowAvenant] = useState(false);
  const [avenant, setAvenant] = useState<AvenantData>({ ...EMPTY_AVENANT });
  const avenantRef = useRef<HTMLDivElement>(null);
  const [newWorkerOpen, setNewWorkerOpen] = useState(false);
  const [newWorker, setNewWorker] = useState({ full_name: "", position: "", cin: "", phone: "" });
  const [inlineWorkerName, setInlineWorkerName] = useState("");


  const createWorkerMutation = useMutation({
    mutationFn: () => createWorker({
      full_name: newWorker.full_name.trim(),
      position: newWorker.position.trim() || null,
      cin: newWorker.cin.trim() || null,
      phone: newWorker.phone.trim() || null,
    }),
    onSuccess: (w) => {
      queryClient.invalidateQueries({ queryKey: ["workers"] });
      setWorkerId(w.id);
      setNewWorkerOpen(false);
      setNewWorker({ full_name: "", position: "", cin: "", phone: "" });
      toast.success("Nouvel employé créé");
    },
    onError: () => toast.error("Erreur lors de la création de l'employé"),
  });

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setLogoDataUrl(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const updateAvenant = <K extends keyof AvenantData>(field: K, value: AvenantData[K]) => {
    setAvenant((prev) => {
      const next = { ...prev, [field]: value };
      if (field === "salBase") {
        const base = parseFloat(value as string) || 0;
        const risque = base * 0.1;
        next.primeRisque = risque ? risque.toFixed(2) : "";
        next.salPoste = base ? (base + risque).toFixed(2) : "";
      }
      return next;
    });
  };

  const openAvenant = () => {
    setAvenant((prev) => ({
      ...prev,
      numContratRef: prev.numContratRef || formData.num_contrat || "",
      salBase: prev.salBase || formData.sal_base || "",
      salNetFinal: prev.salNetFinal || formData.sal_net || "",
      dateSign: prev.dateSign || formData.date_sign || "",
    }));
    setShowAvenant(true);
    setTimeout(() => avenantRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  };

  const { data: workers } = useQuery({ queryKey: ["workers"], queryFn: getWorkers });
  const selectedWorker = workers?.find((w) => w.id === workerId);

  const isContract = isContractDocType(docType);
  const isBaladnaContract = docType === "baladna_contract";
  const isAbsenceAuth = docType === "autorisation_absence";
  const absenceDays = useMemo(
    () => (isAbsenceAuth && formData.absence_date
      ? expandAbsenceDays(
          formData.absence_date,
          formData.absence_mode === "range" ? formData.absence_end_date : undefined,
        )
      : []),
    [isAbsenceAuth, formData.absence_date, formData.absence_mode, formData.absence_end_date],
  );

  // Référence auto-incrémentée : aperçu seulement, le numéro définitif est
  // attribué par la base de données à l'enregistrement (aucun doublon possible).
  const { data: nextReference } = useQuery({
    queryKey: ["next-reference", docType],
    enabled: !isEdit,
    queryFn: () => previewNextReference(docType),
  });

  useEffect(() => {
    if (!isEdit && nextReference) {
      setFormData((p) => ({
        ...p,
        reference: nextReference,
        ...(isContract ? { num_contrat: nextReference } : {}),
      }));
    }
  }, [isContract, isEdit, nextReference]);

  // Load existing document when editing
  useEffect(() => {
    if (!editId) return;
    (async () => {
      const { data, error } = await supabase.from("documents").select("*").eq("id", editId).single();
      if (error || !data) { toast.error("Document introuvable"); return; }
      const content = (data.content || {}) as Record<string, any>;
      const flat: Record<string, string> = {};
      for (const [k, v] of Object.entries(content)) {
        if (k === "worker" || k === "avenant") continue;
        if (typeof v === "string") flat[k] = v;
      }
      // Rétro-compatibilité : les contrats créés avant l'ajout de ces champs
      // s'affichent avec les valeurs par défaut historiques. Elles ne sont
      // persistées que si l'utilisateur enregistre le contrat.
      if (isContractDocType(data.document_type)) {
        flat.num_ss_employeur = flat.num_ss_employeur || DEFAULT_SS_NUMBER;
        flat.type_piece_identite = flat.type_piece_identite || DEFAULT_IDENTITY_DOC_TYPE;
      }
      // Le N° SS du contrat Baladna est toujours figé (y compris pour les
      // documents créés avant cette règle).
      if (data.document_type === "baladna_contract") {
        flat.num_ss_employeur = BALADNA_SS_NUMBER;
      }
      setFormData((p) => ({ ...p, ...flat }));
      if (data.worker_id) setWorkerId(data.worker_id);
      // Le contrat Baladna ne gère pas d'avenant.
      if (content.avenant && typeof content.avenant === "object" && data.document_type !== "baladna_contract") {
        setAvenant({ ...EMPTY_AVENANT, ...content.avenant });
        setShowAvenant(true);
      }
    })();
  }, [editId]);


  const saveMutation = useMutation({
    mutationFn: async () => {
      if (isContract) {
        const ss = (isBaladnaContract
          ? BALADNA_SS_NUMBER
          : (formData.num_ss_employeur || DEFAULT_SS_NUMBER)
        ).trim();
        if (!SS_NUMBER_PATTERN.test(ss)) {
          throw new Error(
            "Le numéro de sécurité sociale de l'employeur doit contenir entre 8 et 20 chiffres",
          );
        }
      }

      if (isAbsenceAuth) {
        if (!formData.absence_date) throw new Error("Sélectionnez une date d'absence");
        if (formData.absence_mode === "range") {
          if (!formData.absence_end_date) throw new Error("Sélectionnez une date de fin");
          if (formData.absence_end_date < formData.absence_date) {
            throw new Error("La date de fin doit être après ou égale à la date de début");
          }
          if (absenceDays.length === 0) {
            throw new Error("La période ne contient aucun jour travaillable (jeudi et vendredi exclus)");
          }
        }
      }

      const avenantPayload = (isContract && !isBaladnaContract && showAvenant ? { ...avenant } : null) as any;

      let targetWorker = selectedWorker;
      let targetWorkerId = workerId;

      // Create the worker on the fly when a manual name was typed
      if (!targetWorkerId && isContract && inlineWorkerName.trim()) {
        const nums = (workers ?? [])
          .map((w) => parseInt(String((w as any).matricule ?? "").replace(/\D/g, ""), 10))
          .filter((n) => !isNaN(n));
        const nextMatricule = String((nums.length ? Math.max(...nums) : 0) + 1);
        const created = await createWorker({
          full_name: inlineWorkerName.trim(),
          position: formData.poste || null,
          matricule: nextMatricule,
          hire_date: formData.date_debut || null,
          date_debut_contrat: formData.date_debut || null,
          date_fin_contrat: formData.date_fin || null,
          duree_contrat: formData.duree_mois || null,
        } as any);
        queryClient.invalidateQueries({ queryKey: ["workers"] });
        targetWorker = created as any;
        targetWorkerId = created.id;
        setWorkerId(created.id);
      }

      if (isAbsenceAuth && !targetWorkerId) throw new Error("Sélectionnez un employé");

      // Contract → employee sync (one-way, done here so no DB trigger loop is possible).
      // Chaque champ commun est écrit s'il est renseigné sur le contrat (il remplit
      // les champs vides de l'employé et met à jour ceux déjà remplis) ; un champ
      // laissé vide sur le contrat n'efface jamais la donnée employé existante.
      if (isContract && targetWorkerId) {
        const overlap: Record<string, string | undefined> = {
          phone: formData.tel,
          address: formData.adresse,
          position: formData.poste,
          date_naissance: formData.date_nais,
          lieu_naissance: formData.lieu_nais,
          cin: formData.cni,
          date_debut_contrat: formData.date_debut,
          date_fin_contrat: formData.date_fin,
          duree_contrat: formData.duree_mois,
        };
        const workerUpdate: Record<string, any> = { sexe: "Masculin" };
        for (const [key, value] of Object.entries(overlap)) {
          if (value && String(value).trim()) workerUpdate[key] = String(value).trim();
        }
        const synced = await updateWorker(targetWorkerId, workerUpdate as any);
        targetWorker = synced as any;
        queryClient.invalidateQueries({ queryKey: ["workers"] });
        queryClient.invalidateQueries({ queryKey: ["worker", targetWorkerId] });
      }

      const contentPayload = isContract
        ? {
            ...formData,
            // Baladna : N° SS employeur toujours figé, même si le champ a été
            // modifié dans l'onglet « Contrat Simple » avant le changement.
            ...(isBaladnaContract ? { num_ss_employeur: BALADNA_SS_NUMBER } : {}),
            sexe: "Masculin",
            worker: targetWorker,
            avenant: avenantPayload,
          }
        : { ...formData, worker: targetWorker, avenant: avenantPayload };

      const saved = isEdit
        ? await updateDocument(editId!, {
            title: `${DOCUMENT_TYPES[docType].label} - ${targetWorker?.full_name}`,
            content: contentPayload,
            // Pour une autorisation d'absence, l'employé peut être changé lors
            // de l'édition : le document et ses absences doivent rester liés
            // au même employé.
            ...(isAbsenceAuth ? { worker_id: targetWorkerId } : {}),
          })
        : await createDocumentWithReference({
            worker_id: targetWorkerId,
            document_type: docType,
            title: `${DOCUMENT_TYPES[docType].label} - ${targetWorker?.full_name}`,
            content: contentPayload,
          });

      // Autorisation d'absence : une absence par jour travaillable, liée au
      // document et à l'employé. Les absences déjà générées par ce document
      // sont remplacées à chaque enregistrement.
      let absenceCount = 0;
      if (isAbsenceAuth) {
        try {
          absenceCount = await syncAbsencesForDocument({
            document_id: saved.id,
            worker_id: targetWorkerId,
            mode: formData.absence_mode === "range" ? "range" : "single",
            start_date: formData.absence_date,
            end_date: formData.absence_mode === "range" ? formData.absence_end_date : undefined,
            reason: formData.reason,
          });
        } catch (error: any) {
          toast.error(error?.message ?? "Le document est enregistré, mais les absences n'ont pas pu être créées.");
        }
      }

      return { ...saved, absenceCount };
    },

    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["workers-with-contract"] });
      queryClient.invalidateQueries({ queryKey: ["next-reference"] });
      if (isAbsenceAuth) {
        queryClient.invalidateQueries({ queryKey: ["absences"] });
        queryClient.invalidateQueries({ queryKey: ["worker-absences"] });
      }
      if (isEdit) queryClient.invalidateQueries({ queryKey: ["document", editId] });
      if (data?.absenceCount) toast.success(`${data.absenceCount} absence(s) créée(s)`);
      toast.success(isEdit ? "Document mis à jour" : "Document sauvegardé");
      navigate(`/documents/${data.id}`);
    },
    onError: (error: any) => toast.error(error?.message ?? "Erreur lors de la sauvegarde"),
  });


  if (!docType || !DOCUMENT_TYPES[docType]) {
    return <p className="text-destructive">Type de document invalide</p>;
  }

  // Un utilisateur ne peut ouvrir directement qu'un type de contrat pour lequel
  // il possède la permission de création. Les autres types restent masqués.
  if (isContractSection && !isEdit && !canDocument(routeType, "create")) {
    return (
      <Forbidden message="Vous n'avez pas la permission de créer ce type de contrat." />
    );
  }

  const fields = formFieldsByType[docType];

  const handleDownloadPdf = () => {
    exportToPdf("document-preview", `${DOCUMENT_TYPES[docType].label}_${selectedWorker?.full_name ?? "doc"}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-[26px]">{isEdit ? "Modifier — " : ""}{DOCUMENT_TYPES[docType].label}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{isEdit ? "Modifiez les informations puis enregistrez les changements" : "Remplissez les informations pour générer le document"}</p>
        </div>
      </div>

      {isBonSection && !isEdit && (
        <Tabs value={docType} onValueChange={(v) => switchBonType(v as DocType)} className="space-y-6">
          <TabsList>
            <TabsTrigger value="bon_sortie">Bon de sortie</TabsTrigger>
            <TabsTrigger value="bon_entree">Bon d'entrée</TabsTrigger>
            <TabsTrigger value="autorisation_absence">Autorisation d'absence</TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      {isContractSection && !isEdit && (canDocument("contract", "create") || canDocument("baladna_contract", "create")) && (
        <Tabs value={docType} onValueChange={(v) => switchContractType(v as DocType)} className="space-y-6">
          <TabsList>
            {canDocument("contract", "create") && (
              <TabsTrigger value="contract">Contrat Simple</TabsTrigger>
            )}
            {canDocument("baladna_contract", "create") && (
              <TabsTrigger value="baladna_contract">Contrat Baladna</TabsTrigger>
            )}
          </TabsList>
        </Tabs>
      )}

      {/* Employee selector - always on top */}
      <div className="panel p-6">
        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">Employé *</Label>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[280px] max-w-md">
            {/* Sélection d'employé pour la création : resignataires exclus pour TOUS les
                types de documents (contrat, bon de sortie, bon d'entrée, avertissement) */}
            <WorkerAutocomplete workers={workers} value={workerId} onChange={setWorkerId} excludeResigned allowedDepartments={isGlobalScope ? undefined : visibleDepartments} />
          </div>
        </div>
        {isContract && !workerId && (
          <div className="mt-4 max-w-md">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">
              Nom de l'employé *
            </Label>
            <Input
              value={inlineWorkerName}
              onChange={(e) => setInlineWorkerName(e.target.value)}
              placeholder="Saisir le nom complet du nouvel employé"
              className="h-11"
            />
            <p className="text-xs text-muted-foreground mt-2">
              Aucun employé sélectionné : cet employé sera créé automatiquement à l'enregistrement du contrat.
            </p>
          </div>
        )}

      </div>

      <Dialog open={newWorkerOpen} onOpenChange={setNewWorkerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajouter un nouvel employé</DialogTitle>
            <DialogDescription>Cet employé sera ajouté à la liste et sélectionné pour ce contrat.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">Nom complet *</Label>
              <Input value={newWorker.full_name} onChange={(e) => setNewWorker(p => ({ ...p, full_name: e.target.value }))} className="h-11" placeholder="Nom et prénom" />
            </div>
            <div>
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">Poste</Label>
              <Input value={newWorker.position} onChange={(e) => setNewWorker(p => ({ ...p, position: e.target.value }))} className="h-11" placeholder="Poste / Fonction" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">CIN</Label>
                <Input value={newWorker.cin} onChange={(e) => setNewWorker(p => ({ ...p, cin: e.target.value }))} className="h-11" />
              </div>
              <div>
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">Téléphone</Label>
                <Input value={newWorker.phone} onChange={(e) => setNewWorker(p => ({ ...p, phone: e.target.value }))} className="h-11" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewWorkerOpen(false)}>Annuler</Button>
            <Button
              onClick={() => createWorkerMutation.mutate()}
              disabled={!newWorker.full_name.trim() || createWorkerMutation.isPending}
            >
              {createWorkerMutation.isPending ? "Création..." : "Créer et sélectionner"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      {isContract ? (
        /* Contract: full-width form then full-width preview */
        <div className="space-y-6">
          <div className="panel space-y-6 p-6 w-full max-w-4xl mx-auto">
            {/* Logo */}
            <div className="flex items-end justify-end border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <img src={defaultLogo} alt="Logo ERCM" className="h-12 w-auto" />
              </div>
            </div>

            <ContractForm formData={formData} setFormData={setFormData} worker={selectedWorker} isBaladna={isBaladnaContract} />

            <div className="flex flex-wrap gap-3 pt-2 border-t border-border">
              {canDocument(docType, isEdit ? "edit" : "create") && (
                <Button onClick={() => saveMutation.mutate()} disabled={(!workerId && !inlineWorkerName.trim()) || saveMutation.isPending} className="flex-1 min-w-[160px]">
                  <Save className="w-4 h-4 mr-2" />{saveMutation.isPending ? "Sauvegarde..." : "Sauvegarder"}
                </Button>
              )}
              <Button onClick={() => window.print()} variant="outline">
                <Printer className="w-4 h-4 mr-2" />Imprimer
              </Button>
              <Button onClick={handleDownloadPdf} variant="outline" >
                <Download className="w-4 h-4 mr-2" />PDF
              </Button>
              {!isBaladnaContract && (
                <Button onClick={openAvenant} variant="secondary" >
                  <Plus className="w-4 h-4 mr-2" />Avenant
                </Button>
              )}
            </div>

            {/* Avenant inline form (contrat simple uniquement) */}
            {!isBaladnaContract && showAvenant && (
              <div className="mt-4 space-y-4 rounded-lg border-2 border-primary/40 bg-accent/40 p-4">
                <h3 className="text-center font-bold text-lg">📎 ملحق رقم {avenant.numAvenant} - تفصيل الأجر</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div><Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">رقم الملحق</Label>
                    <Input value={avenant.numAvenant} onChange={(e) => updateAvenant("numAvenant", e.target.value)} className="h-11" /></div>
                  <div><Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">رقم العقد المرجعي</Label>
                    <Input value={avenant.numContratRef} onChange={(e) => updateAvenant("numContratRef", e.target.value)} className="h-11" /></div>
                  <div><Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">تاريخ التحرير</Label>
                    <DateInput value={avenant.dateSign} onChange={(e) => updateAvenant("dateSign", e.target.value)} className="h-11" /></div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div><Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">الأجر القاعدي (DA)</Label>
                    <Input value={avenant.salBase} onChange={(e) => updateAvenant("salBase", e.target.value)} className="h-11" /></div>
                  <div><Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">علاوة الخطر 10% (DA)</Label>
                    <Input value={avenant.primeRisque} onChange={(e) => updateAvenant("primeRisque", e.target.value)} className="h-11" /></div>
                  <div><Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">أجر المنصب (DA)</Label>
                    <Input value={avenant.salPoste} onChange={(e) => updateAvenant("salPoste", e.target.value)} className="h-11" /></div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div><Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">منحة النقل (DA)</Label>
                    <Input value={avenant.primeTransport} onChange={(e) => updateAvenant("primeTransport", e.target.value)} className="h-11" /></div>
                  <div><Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">منحة السلة (DA)</Label>
                    <Input value={avenant.primePanier} onChange={(e) => updateAvenant("primePanier", e.target.value)} className="h-11" /></div>
                  <div><Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">الأجر الصافي النهائي (DA)</Label>
                    <Input value={avenant.salNetFinal} onChange={(e) => updateAvenant("salNetFinal", e.target.value)} className="h-11" /></div>
                </div>
                <Button type="button" variant="outline" onClick={() => setShowAvenant(false)} size="sm">Masquer le ملحق</Button>
              </div>
            )}
          </div>

          {selectedWorker && (
            <div id="document-preview">
              {docType === "baladna_contract" ? (
                <BaladnaContract
                  worker={selectedWorker}
                  data={{ ...formData, num_ss_employeur: BALADNA_SS_NUMBER }}
                  logoDataUrl={logoDataUrl}
                />
              ) : (
                <SimpleContract worker={selectedWorker} data={formData} logoDataUrl={logoDataUrl} />
              )}
              {!isBaladnaContract && showAvenant && (
                <div ref={avenantRef}>
                  <AvenantPreview worker={selectedWorker} avenant={avenant} contractData={formData} logoDataUrl={logoDataUrl} />
                </div>
              )}
            </div>
          )}

        </div>
      ) : (
        /* Other doc types: side by side */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-card border rounded-xl p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">
                  Référence (automatique)
                </Label>
                <Input value={formData.reference ?? ""} readOnly disabled className="h-11 font-semibold" />
                <p className="text-xs text-muted-foreground mt-1">
                  Numéro attribué automatiquement à l'enregistrement — non modifiable.
                </p>
              </div>
              {docType === "autorisation_absence" ? (
                <>
                  <div className="sm:col-span-2">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">
                      Période
                    </Label>
                    <RadioGroup
                      value={formData.absence_mode === "range" ? "range" : "single"}
                      onValueChange={(v) => setFormData((p) => ({ ...p, absence_mode: v }))}
                      className="flex flex-wrap gap-4"
                    >
                      <div className="flex items-center gap-2">
                        <RadioGroupItem value="single" id="absence-mode-single" />
                        <Label htmlFor="absence-mode-single" className="text-sm font-medium mb-0 cursor-pointer">Date unique</Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <RadioGroupItem value="range" id="absence-mode-range" />
                        <Label htmlFor="absence-mode-range" className="text-sm font-medium mb-0 cursor-pointer">Intervalle (début → fin)</Label>
                      </div>
                    </RadioGroup>
                  </div>

                  {formData.absence_mode === "range" ? (
                    <>
                      <div>
                        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">Du *</Label>
                        <DateInput
                          value={formData.absence_date ?? ""}
                          onChange={(e) => setFormData((p) => ({ ...p, absence_date: e.target.value }))}
                          className="h-11"
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">Au *</Label>
                        <DateInput
                          value={formData.absence_end_date ?? ""}
                          onChange={(e) => setFormData((p) => ({ ...p, absence_end_date: e.target.value }))}
                          className="h-11"
                        />
                      </div>
                    </>
                  ) : (
                    <div className="sm:col-span-2">
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">Date d'absence *</Label>
                      <DateInput
                        value={formData.absence_date ?? ""}
                        onChange={(e) => setFormData((p) => ({ ...p, absence_date: e.target.value }))}
                        className="h-11"
                      />
                    </div>
                  )}

                  <div className="sm:col-span-2">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">Motif</Label>
                    <Textarea
                      value={formData.reason ?? ""}
                      onChange={(e) => setFormData((p) => ({ ...p, reason: e.target.value }))}
                      placeholder="Ex: Raisons familiales"
                      rows={3}
                    />
                  </div>

                  {absenceDays.length > 0 && (
                    <div className="sm:col-span-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">
                      {absenceDays.length} absence{absenceDays.length > 1 ? "s" : ""}{" "}
                      {absenceDays.length > 1 ? "seront créées" : "sera créée"}
                      {formData.absence_mode === "range" ? " (jeudi et vendredi exclus)" : ""}.
                    </div>
                  )}
                  {formData.absence_mode === "range" && formData.absence_date && formData.absence_end_date && absenceDays.length === 0 && (
                    <div className="sm:col-span-2 rounded-lg border border-warning/25 bg-warning/10 p-3 text-sm text-warning">
                      La période sélectionnée ne contient aucun jour travaillable (jeudi et vendredi exclus).
                    </div>
                  )}
                </>
              ) : (
                fields.map((field) => (
                  <div key={field.key} className={field.type === "textarea" ? "sm:col-span-2" : ""}>
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">{field.label}</Label>
                    {field.type === "textarea" ? (
                      <Textarea
                        value={formData[field.key] ?? ""}
                        onChange={(e) => setFormData((p) => ({ ...p, [field.key]: e.target.value }))}
                        placeholder={field.placeholder}
                        rows={3}
                      />
                    ) : field.type === "date" ? (
                      <DateInput
                        value={formData[field.key] ?? ""}
                        onChange={(e) => setFormData((p) => ({ ...p, [field.key]: e.target.value }))}
                        className="h-11"
                      />
                    ) : (
                      <Input
                        type={field.type ?? "text"}
                        value={formData[field.key] ?? ""}
                        onChange={(e) => setFormData((p) => ({ ...p, [field.key]: e.target.value }))}
                        placeholder={field.placeholder}
                        className="h-11"
                      />
                    )}
                  </div>
                ))
              )}
              {docType === "bon_sortie" && !!formData.sortie_time && (
                <div>
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 block">
                    Heure de rentrée
                  </Label>
                  <Input
                    type="time"
                    value={formData.rentree_time ?? ""}
                    onChange={(e) => setFormData((p) => ({ ...p, rentree_time: e.target.value }))}
                    className="h-11"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Affiché car l'employé est sorti — renseignez l'heure de retour.
                  </p>
                </div>
              )}
            </div>
            <div className="flex gap-3 pt-2 border-t border-border">
              {canDocument(docType, isEdit ? "edit" : "create") && (
                <Button
                  onClick={() => saveMutation.mutate()}
                  disabled={
                    !workerId ||
                    saveMutation.isPending ||
                    (isAbsenceAuth && (
                      !formData.absence_date ||
                      (formData.absence_mode === "range" && (!formData.absence_end_date || absenceDays.length === 0))
                    ))
                  }
                  className="flex-1"
                >
                  <Save className="w-4 h-4 mr-2" />{saveMutation.isPending ? "Sauvegarde..." : "Sauvegarder"}
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex justify-end gap-2">
              <Button onClick={() => window.print()} variant="outline" size="sm" disabled={!selectedWorker}>
                <Printer className="w-4 h-4 mr-2" />Imprimer
              </Button>
              <Button onClick={handleDownloadPdf} variant="outline" size="sm" disabled={!selectedWorker}>
                <Download className="w-4 h-4 mr-2" />Télécharger PDF
              </Button>
            </div>
            <div id="document-preview">
              {selectedWorker ? (
                <DocumentPreview type={docType} worker={selectedWorker} data={formData} />
              ) : (
                <div className="panel p-10 text-center text-sm text-muted-foreground">
                  Sélectionnez un employé pour afficher l'aperçu du document.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
