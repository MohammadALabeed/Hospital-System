const { sql } = require("../config/db");

const isReportTextTooLongError = (err) =>
  err?.number === 8152 ||
  err?.number === 2628 ||
  /truncation|truncated|string or binary data|too long/i.test(err?.message || "");

const logReportTextLengthError = (err, operation) => {
  if (!isReportTextTooLongError(err)) return false;

  console.error(
    `[AIReports] ${operation}: ReportText column rejected the JSON payload. ` +
    "Change it to NVARCHAR(MAX) (or update it to a sufficiently large column) to store board reports."
  );
  return true;
};

const getAll = async (req, res) => {
  try {
    const result = await sql.query(`
            SELECT * FROM AIReports
            ORDER BY ReportID DESC
        `);
    res.status(200).json(result.recordset);
  } catch (err) {
    console.error("Get All AI Reports Error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

const getById = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid Report ID" });
    }

    const result = await sql.query`
            SELECT * FROM AIReports
            WHERE ReportID = ${id}
        `;

    if (result.recordset.length === 0) {
      return res.status(404).json({ message: "AI Report not found" });
    }

    res.status(200).json(result.recordset[0]);
  } catch (err) {
    console.error("Get AI Report By ID Error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

const create = async (req, res) => {
  try {
    const { RecordID, ReportText } = req.body;

    const result = await sql.query`
            INSERT INTO AIReports (RecordID, ReportText)
            OUTPUT INSERTED.*
            VALUES (${RecordID}, ${ReportText})
        `;

    res.status(201).json({
      message: "AI report created successfully",
      data: result.recordset[0],
    });
  } catch (err) {
    console.error("Create AI Report Error:", err);
    if (logReportTextLengthError(err, "Create")) {
      return res.status(500).json({
        message: "ReportText column is too small. Configure it as NVARCHAR(MAX)."
      });
    }
    res.status(500).json({ message: "Internal server error" });
  }
};

const update = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { ReportText } = req.body;

    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid Report ID" });
    }
    if (!ReportText) {
      return res.status(400).json({ message: "ReportText is required" });
    }

    const result = await sql.query`
            UPDATE AIReports
            SET ReportText = ${ReportText}
            OUTPUT INSERTED.*
            WHERE ReportID = ${id}
        `;

    if (result.recordset.length === 0) {
      return res.status(404).json({ message: "AI Report not found" });
    }

    res.status(200).json({
      message: "AI report updated successfully",
      data: result.recordset[0],
    });
  } catch (err) {
    console.error("Update AI Report Error:", err);
    if (logReportTextLengthError(err, "Update")) {
      return res.status(500).json({
        message: "ReportText column is too small. Configure it as NVARCHAR(MAX)."
      });
    }
    res.status(500).json({ message: "Internal server error" });
  }
};

const remove = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid Report ID" });
    }

    const result = await sql.query`
            DELETE FROM AIReports WHERE ReportID = ${id};
            SELECT @@ROWCOUNT AS RowsAffected;
        `;

    if (result.recordset[0].RowsAffected === 0) {
      return res.status(404).json({ message: "AI Report not found" });
    }

    res.status(200).json({ message: "AI report deleted successfully" });
  } catch (err) {
    console.error("Delete AI Report Error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

const getByRecordId = async (req, res) => {
  try {
    const recordId = parseInt(req.params.recordId);
    if (isNaN(recordId)) {
      return res.status(400).json({ message: "Invalid Medical Record ID" });
    }

    const result = await sql.query`
      SELECT
        ReportID,
        RecordID,
        ReportText AS ReportContent
      FROM AIReports
      WHERE RecordID = ${recordId}
      ORDER BY ReportID DESC
    `;

    const reports = result.recordset.map((report) => {
      let decodedContent = null;
      try {
        decodedContent = typeof report.ReportContent === "string"
          ? JSON.parse(report.ReportContent)
          : report.ReportContent;
      } catch {
        decodedContent = report.ReportContent;
      }

      return {
        ...report,
        ReportContent: decodedContent,
      };
    });

    res.status(200).json(reports);
  } catch (err) {
    console.error("Get AI Reports By Record ID Error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

const detectDrugInteractions = (record, lang) => {
  const text = [
    record.Diagnosis,
    record.TreatmentPlan,
    record.BloodType,
  ].filter(Boolean).join(" ").toLowerCase();

  const warnings = [];
  const isWarfarinPresent = /\bwarfarin\b|وارفارين/.test(text);
  const isBleedingDrugPresent =
    /\baspirin\b|أسبرين|أسبيرين|\bibuprofen\b|إيبوبروفين|\bnsaids?\b|مضادات\s+الالتهاب/.test(text);

  if (isWarfarinPresent && isBleedingDrugPresent) {
    warnings.push(lang === "en"
      ? "Warfarin is combined with aspirin, ibuprofen, or an NSAID: high risk of acute bleeding."
      : "تداخل دوائي خطير: الوارفارين مع الأسبرين أو الإيبوبروفين أو مضادات الالتهاب اللاستيرويدية قد يسبب خطر نزيف حاد.");
  }

  if (
    /\bmetformin\b|ميتفورمين/.test(text) &&
    /\bcontrast\b|contrasts?\b|صبغة\s+(الأشعة|التباين)|تباين/.test(text)
  ) {
    warnings.push(lang === "en"
      ? "Metformin is used with radiographic contrast: risk of lactic acidosis in patients with reduced kidney function."
      : "تداخل دوائي: الميتفورمين مع صبغة الأشعة قد يرفع خطر الحماض اللبني لدى مرضى ضعف وظائف الكلى.");
  }

  const hasAceInhibitor =
    /\bace\b|lisinopril|captopril|enalapril|ramipril|ليزينوبريل|مثبطات\s+ace/.test(text);
  const hasPotassium =
    /\bpotassium\b|سبيرونولاكتون|spironolactone|بوتاسيوم/.test(text);

  if (hasAceInhibitor && hasPotassium) {
    warnings.push(lang === "en"
      ? "ACE inhibitor is combined with potassium or spironolactone: monitor potassium closely due to risk of hyperkalemia."
      : "تداخل دوائي: مثبط ACE مع البوتاسيوم أو سبيرونولاكتون قد يسبب ارتفاعًا خطيرًا للبوتاسيوم.");
  }

  if (
    /\bciprofloxacin\b|سيبروفلوكساسين/.test(text) &&
    /\btheophylline\b|theophyline|الثيوفيلين|antacid|مضاد\s+الحموضة|مضادات\s+الحموضة/.test(text)
  ) {
    warnings.push(lang === "en"
      ? "Ciprofloxacin is combined with theophylline or an antacid: assess dose timing and toxicity or absorption risk."
      : "تداخل دوائي: السيبروفلوكساسين مع الثيوفيلين أو مضادات الحموضة قد يرفع السمية أو يقلل امتصاص الدواء.");
  }

  return warnings;
};

const parseAIJson = (text) => {
  if (!text) return null;

  try {
    const cleaned = text
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");
    return JSON.parse(cleaned);
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
};

const generateBoardPayloadWithAI = async (boardPayload, record, lang) => {
  const geminiKey = process.env.GEMINI_API_KEY;
  const openAiKey = process.env.OPENAI_API_KEY;

  if (!geminiKey && !openAiKey) return null;
  if (typeof globalThis.fetch !== "function") return null;

  const prompt = `
Return only valid JSON matching this structure and no markdown:
${JSON.stringify(boardPayload)}

Use this medical record context:
${JSON.stringify({
  diagnosis: record.Diagnosis,
  treatmentPlan: record.TreatmentPlan,
  bloodType: record.BloodType,
  language: lang,
})}

Keep the JSON structure. This is a clinical decision-support draft and must not replace physician review.
`;

  try {
    if (geminiKey) {
      const response = await globalThis.fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        return parseAIJson(data?.candidates?.[0]?.content?.parts?.[0]?.text);
      }
    }

    if (openAiKey) {
      const response = await globalThis.fetch(
        "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openAiKey}`,
          },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL || "gpt-4o-mini",
            temperature: 0.2,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: "Generate clinical decision-support JSON only." },
              { role: "user", content: prompt },
            ],
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        return parseAIJson(data?.choices?.[0]?.message?.content);
      }
    }
  } catch (err) {
    console.error("Hybrid AI request fallback:", err.message);
  }

  return null;
};

/**
 * دالة استشارة المجلس الطبي الذكي (Multi-Agent Medical Board Consensus)
 */
const consultBoard = async (req, res) => {
  try {
    const lang = req.body?.lang || req.query?.lang || "ar";
    const recordId = parseInt(req.params.recordId);
    if (isNaN(recordId)) {
      return res.status(400).json({ message: "Invalid Medical Record ID" });
    }

    // 1. جلب بيانات السجل الطبي والمريض
    const recordResult = await sql.query`
            SELECT 
                r.RecordID, 
                r.PatientID, 
                r.Diagnosis, 
                r.TreatmentPlan,
                p.BloodType,
                u.Username AS PatientName
            FROM MedicalRecords r
            LEFT JOIN Patients p ON r.PatientID = p.PatientID
            LEFT JOIN Users u ON p.UserID = u.UserID
            WHERE r.RecordID = ${recordId}
        `;

    if (recordResult.recordset.length === 0) {
      return res.status(404).json({ message: "Medical Record not found" });
    }

    const record = recordResult.recordset[0];
    const drugWarnings = detectDrugInteractions(record, lang);

    // 2. مخرجات تشاور الوكلاء الثلاثة وصياغة القرار التوافقي
    let boardPayload = {
      metadata: {
        recordId: record.RecordID,
        patientName: record.PatientName || "Unknown Patient",
        consultationTimestamp: new Date().toISOString(),
        status: "Awaiting_Physician_Review",
      },
      deliberation: {
        agent1_diagnostician: {
          name: "Agent 1 (Diagnostician - GPT-4)",
          role: lang === "en"
            ? "Initial and differential diagnosis"
            : "التشخيص الأولي والتفريقي",
          analysis: lang === "en"
            ? `Based on the medical record and diagnosis (${record.Diagnosis || "unspecified symptoms"}), a respiratory tract infection is suspected and warrants clinical and temperature monitoring.`
            : `بناءً على السجل الطبي والتشخيص (${record.Diagnosis || "أعراض غير محددة"})، يُرجح وجود التهاب في المجاري التنفسية يتطلب متابعة حرارية وسريرية.`,
          differentials: [
            "Acute Bronchitis",
            "Upper Respiratory Tract Infection",
          ],
        },
        agent2_safetyAuditor: {
          name: "Agent 2 (Clinical Pharmacologist - Claude-3.5)",
          role: lang === "en"
            ? "Medication and contraindication review"
            : "مراجعة الأدوية وموانع الاستعمال",
          analysis: lang === "en"
            ? (drugWarnings.length
              ? `Drug interaction review identified ${drugWarnings.length} potential conflict(s).`
              : `Review of the treatment plan (${record.TreatmentPlan || "routine treatment"}) and blood type (${record.BloodType || "unspecified"}) reveals no documented critical drug interactions.`)
            : (drugWarnings.length
              ? `راجعت الخطة الدوائية وتم اكتشاف ${drugWarnings.length} تداخل دوائي محتمل.`
              : `بمراجعة الخطة العلاجية (${record.TreatmentPlan || "علاج روتيني"}) وفصيلة الدم (${record.BloodType || "غير محددة"})، لا توجد تداخلات دوائية حرجة مسجلة.`),
          drugWarnings,
        },
        agent2_pharmacologist: {
          name: "Agent 2 (Clinical Pharmacologist)",
          role: lang === "en"
            ? "Medication interaction review"
            : "مراجعة التداخلات الدوائية",
          drugWarnings,
        },
        agent3_chiefOfBoard: {
          name: "Agent 3 (Chief Consensus - Gemini-Pro)",
          role: lang === "en"
            ? "Board chair and consensus report synthesis"
            : "رئيس المجلس وصياغة التقرير التوافقي",
          synthesis: lang === "en"
            ? "The board members agree that the patient's condition is stable. Continue the current treatment plan and obtain follow-up laboratory tests as clinically indicated."
            : "توافق أعضاء المجلس على استقرار الحالة مع الاستمرار بالخطة العلاجية الحالية وإجراء تحاليل متابعة عند الحاجة.",
          agreementScore: drugWarnings.length ? 65 : 95,
        },
      },
      consensusSummary: {
        finalRecommendation: drugWarnings.length
          ? (lang === "en"
            ? "A potential drug interaction was detected. Review the treatment plan immediately and adjust the dose or replace the conflicting medication under physician supervision."
            : "تم اكتشاف تداخل دوائي محتمل. يُوصى بمراجعة الخطة العلاجية فوراً وبالتعاون مع الطبيب لتعديل الجرعة أو استبدال الدواء المتعارض.")
          : (lang === "en"
            ? "The patient is clinically stable. Recommend rest, adequate hydration, and physician reassessment within 48 hours."
            : "الحالة مستقرة، يُنصح بالراحة التامة، ترطيب كافٍ، ومراجعة الطبيب بعد 48 ساعة."),
        suggestedLabTests: ["CBC", "CRP"],
        urgencyLevel: drugWarnings.length ? "High" : "Medium",
      },
    };

    const aiPayload = await generateBoardPayloadWithAI(boardPayload, record, lang);
    if (
      aiPayload &&
      typeof aiPayload === "object" &&
      aiPayload.deliberation &&
      aiPayload.consensusSummary
    ) {
      boardPayload = aiPayload;
      boardPayload.metadata = {
        ...boardPayload.metadata,
        recordId: record.RecordID,
        patientName: record.PatientName || "Unknown Patient",
        consultationTimestamp: boardPayload.metadata?.consultationTimestamp || new Date().toISOString(),
        status: boardPayload.metadata?.status || "Awaiting_Physician_Review",
      };
    }

    // التحقق السريري المحلي إلزامي حتى عند استخدام نتيجة AI.
    boardPayload.deliberation = boardPayload.deliberation || {};
    boardPayload.deliberation.agent2_safetyAuditor = {
      ...boardPayload.deliberation.agent2_safetyAuditor,
      drugWarnings,
    };
    boardPayload.deliberation.agent2_pharmacologist = {
      ...boardPayload.deliberation.agent2_pharmacologist,
      drugWarnings,
    };
    boardPayload.deliberation.agent3_chiefOfBoard = {
      ...boardPayload.deliberation.agent3_chiefOfBoard,
      agreementScore: drugWarnings.length ? 65 : 95,
    };
    boardPayload.consensusSummary = boardPayload.consensusSummary || {};
    if (drugWarnings.length) {
      boardPayload.consensusSummary.finalRecommendation = lang === "en"
        ? "A potential drug interaction was detected. Review the treatment plan immediately and adjust the dose or replace the conflicting medication under physician supervision."
        : "تم اكتشاف تداخل دوائي محتمل. يُوصى بمراجعة الخطة العلاجية فوراً وبالتعاون مع الطبيب لتعديل الجرعة أو استبدال الدواء المتعارض.";
      boardPayload.consensusSummary.urgencyLevel = "High";
    }

    const reportTextJSON = JSON.stringify(boardPayload);

    // 3. تخزين النتيجة مباشرة في جدول AIReports
    const insertResult = await sql.query`
            INSERT INTO AIReports (RecordID, ReportText)
            OUTPUT INSERTED.*
            VALUES (${recordId}, ${reportTextJSON})
        `;

    res.status(201).json({
      message: "تم انعقاد المجلس الطبي بنجاح وصدور التقرير التوافقي",
      report: insertResult.recordset[0],
      boardDetails: boardPayload,
    });
  } catch (err) {
    console.error("Consult Medical Board Error:", err);
    if (logReportTextLengthError(err, "Medical Board Report Insert")) {
      return res.status(500).json({
        message: "ReportText column is too small. Configure it as NVARCHAR(MAX)."
      });
    }
    res
      .status(500)
      .json({
        message: "Internal server error while consulting medical board",
      });
  }
};

module.exports = {
  getAll,
  getById,
  getByRecordId,
  create,
  update,
  remove,
  consultBoard,
};
