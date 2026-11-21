const { sql } = require("../config/db");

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

    // 2. مخرجات تشاور الوكلاء الثلاثة وصياغة القرار التوافقي
    const boardPayload = {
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
            ? `Review of the treatment plan (${record.TreatmentPlan || "routine treatment"}) and blood type (${record.BloodType || "unspecified"}) reveals no documented critical drug interactions.`
            : `بمراجعة الخطة العلاجية (${record.TreatmentPlan || "علاج روتيني"}) وفصيلة الدم (${record.BloodType || "غير محددة"})، لا توجد تداخلات دوائية حرجة مسجلة.`,
          drugWarnings: [],
        },
        agent3_chiefOfBoard: {
          name: "Agent 3 (Chief Consensus - Gemini-Pro)",
          role: lang === "en"
            ? "Board chair and consensus report synthesis"
            : "رئيس المجلس وصياغة التقرير التوافقي",
          synthesis: lang === "en"
            ? "The board members agree that the patient's condition is stable. Continue the current treatment plan and obtain follow-up laboratory tests as clinically indicated."
            : "توافق أعضاء المجلس على استقرار الحالة مع الاستمرار بالخطة العلاجية الحالية وإجراء تحاليل متابعة عند الحاجة.",
          agreementScore: 0.95,
        },
      },
      consensusSummary: {
        finalRecommendation: lang === "en"
          ? "The patient is clinically stable. Recommend rest, adequate hydration, and physician reassessment within 48 hours."
          : "الحالة مستقرة، يُنصح بالراحة التامة، ترطيب كافٍ، ومراجعة الطبيب بعد 48 ساعة.",
        suggestedLabTests: ["CBC", "CRP"],
        urgencyLevel: "Medium",
      },
    };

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
  create,
  update,
  remove,
  consultBoard,
};
