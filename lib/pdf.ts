import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { QuizData, QuizResult, QuizConfig } from "@/types/quiz";

export function exportBlankExamPDF(quiz: QuizData, config?: QuizConfig) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  let currentY = 18;

  // Header Banner
  doc.setFillColor(30, 41, 59); // Slate-800
  doc.rect(0, 0, pageWidth, 28, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("QUIZMASTER  •  EXAMINATION PAPER", 14, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("STRUCTURED CURRICULUM ASSESSMENT", 14, 20);

  // Date and Time limit in banner
  const timeLimitText = config?.timeLimit ? `Time Limit: ${config.timeLimit} Mins` : "Untimed";
  doc.text(timeLimitText, pageWidth - 14, 20, { align: "right" });

  currentY = 38;

  // Exam Title & Scope
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  const splitTitle = doc.splitTextToSize(quiz.title, pageWidth - 28);
  doc.text(splitTitle, 14, currentY);
  currentY += splitTitle.length * 6 + 2;

  if (quiz.description) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    const splitDesc = doc.splitTextToSize(quiz.description, pageWidth - 28);
    doc.text(splitDesc, 14, currentY);
    currentY += splitDesc.length * 5 + 4;
  }

  // Student Info Box
  doc.setDrawColor(203, 213, 225); // Slate-300
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, currentY, pageWidth - 28, 20, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text("Candidate Name:", 18, currentY + 7);
  doc.setDrawColor(148, 163, 184);
  doc.line(50, currentY + 8, 120, currentY + 8);

  doc.text("Date:", 126, currentY + 7);
  doc.line(138, currentY + 8, 175, currentY + 8);

  doc.text("Score / Grade:", 18, currentY + 15);
  doc.line(45, currentY + 16, 85, currentY + 16);

  doc.text("Proctor Sig:", 126, currentY + 15);
  doc.line(150, currentY + 16, 185, currentY + 16);

  currentY += 28;

  // Instructions
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text("INSTRUCTIONS FOR STUDENTS:", 14, currentY);
  currentY += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    "1. Read each question carefully. Write clearly with pen or pencil.\n2. For Multiple Choice and True/False, mark an 'X' in the selected bracket [ X ].\n3. For subjective and fill-in-the-blank questions, provide your answer concisely in the designated ruled space.",
    14,
    currentY
  );
  currentY += 16;

  // Divider
  doc.setDrawColor(226, 232, 240);
  doc.line(14, currentY, pageWidth - 14, currentY);
  currentY += 8;

  // Questions loop
  quiz.questions.forEach((q, index) => {
    // Check page overflow
    if (currentY > 250) {
      doc.addPage();
      currentY = 20;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);

    const qNum = `Q${index + 1}. [${q.type.replace(/_/g, " ").toUpperCase()}]`;
    doc.text(qNum, 14, currentY);

    const questionLines = doc.splitTextToSize(q.question, pageWidth - 32);
    doc.setFont("helvetica", "normal");
    doc.text(questionLines, 14, currentY + 5);
    currentY += questionLines.length * 5 + 6;

    // Render Answer Choices / Ruled area
    if (q.type === "multiple_choice" && q.options && q.options.length > 0) {
      q.options.forEach((opt) => {
        if (currentY > 265) {
          doc.addPage();
          currentY = 20;
        }
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(51, 65, 85);
        const optLines = doc.splitTextToSize(`[   ]   ${opt}`, pageWidth - 35);
        doc.text(optLines, 20, currentY);
        currentY += optLines.length * 4.5 + 2;
      });
      currentY += 4;
    } else if (q.type === "true_false") {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      doc.text("[   ]   True         [   ]   False", 20, currentY);
      currentY += 9;
    } else if (q.type === "fill_in_the_blank") {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text("Candidate Answer:", 20, currentY);
      doc.setDrawColor(148, 163, 184);
      doc.line(52, currentY + 1, pageWidth - 20, currentY + 1);
      currentY += 10;
    } else if (q.type === "short_answer") {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text("Candidate Written Response:", 20, currentY);
      currentY += 4;
      doc.setDrawColor(203, 213, 225);
      // Draw 3 ruled lines
      for (let i = 0; i < 3; i++) {
        doc.line(20, currentY, pageWidth - 20, currentY);
        currentY += 6;
      }
      currentY += 4;
    }

    currentY += 4;
  });

  // Footer on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `QuizMaster Exam Paper  •  Page ${p} of ${totalPages}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 10,
      { align: "center" }
    );
  }

  const safeFilename = quiz.title.toLowerCase().replace(/[^a-z0-9]/g, "_").slice(0, 30);
  doc.save(`${safeFilename || "exam"}_blank_paper.pdf`);
}

export function exportResultsPDF(result: QuizResult, quizTitle: string) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(55, 48, 163); // Academic Indigo-800
  doc.rect(0, 0, pageWidth, 32, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("QUIZMASTER", 14, 14);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("Performance Certificate & Detailed Evaluation", 14, 23);

  // Score Badge in Header
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(pageWidth - 44, 6, 30, 20, 3, 3, "F");
  doc.setTextColor(79, 70, 229);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(`${result.percentage}%`, pageWidth - 29, 16, { align: "center" });
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text("FINAL SCORE", pageWidth - 29, 22, { align: "center" });

  let currentY = 42;

  // Metadata Card
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, currentY, pageWidth - 28, 26, 3, 3, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text("ASSESSMENT TITLE:", 18, currentY + 8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);
  const truncatedTitle = doc.splitTextToSize(quizTitle, 100);
  doc.text(truncatedTitle[0] || quizTitle, 60, currentY + 8);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(71, 85, 105);
  doc.text("STUDENT NAME:", 18, currentY + 16);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);
  doc.text(result.studentName || "Candidate", 60, currentY + 16);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(71, 85, 105);
  doc.text("DATE & TIME:", 18, currentY + 23);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);
  doc.text(new Date(result.generatedAt).toLocaleString(), 60, currentY + 23);

  // Right column stats
  doc.setFont("helvetica", "bold");
  doc.setTextColor(71, 85, 105);
  doc.text("ACCURACY RATIO:", 120, currentY + 8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);
  doc.text(`${result.score} / ${result.totalQuestions} Questions`, 160, currentY + 8);

  const durationMin = result.timeSpentSeconds
    ? `${Math.floor(result.timeSpentSeconds / 60)}m ${result.timeSpentSeconds % 60}s`
    : "Self-paced";
  doc.setFont("helvetica", "bold");
  doc.setTextColor(71, 85, 105);
  doc.text("TIME SPENT:", 120, currentY + 16);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);
  doc.text(durationMin, 160, currentY + 16);

  currentY += 34;

  // Table of questions and answers
  const tableData = result.gradedQuestions.map((q, idx) => [
    `#${idx + 1}`,
    q.question,
    q.userAnswer || "(No answer)",
    q.correctAnswer,
    q.isCorrect ? "CORRECT (+1)" : "INCORRECT (0)",
    q.feedback || q.explanation || "N/A",
  ]);

  autoTable(doc, {
    startY: currentY,
    head: [["#", "Question", "Your Answer", "Reference Answer", "Status", "AI Explanation & Feedback"]],
    body: tableData,
    theme: "striped",
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [51, 65, 85],
    },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 46 },
      2: { cellWidth: 32 },
      3: { cellWidth: 32 },
      4: { cellWidth: 24, fontStyle: "bold" },
      5: { cellWidth: 38 },
    },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 4) {
        if (data.cell.raw === "CORRECT (+1)") {
          data.cell.styles.textColor = [22, 101, 52]; // Green-800
        } else {
          data.cell.styles.textColor = [185, 28, 28]; // Red-700
        }
      }
    },
    margin: { left: 14, right: 14 },
  });

  // Footer on each page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `QuizMaster  •  Evaluation Report  •  Page ${p} of ${totalPages}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: "center" }
    );
  }

  const safeFilename = (result.studentName || "student").toLowerCase().replace(/[^a-z0-9]/g, "_");
  doc.save(`${safeFilename}_quiz_report.pdf`);
}
