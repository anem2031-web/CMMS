// Entirely synthetic. No database client, credentials or network calls.
export function example(count = 18, extraLines = 10, withRefunds = true) {
  const money = n => (n / 100).toFixed(2);
  const invoices = Array.from({ length: count }, (_, n) => {
    const itemCount = n === 9 || count === 1 ? extraLines : n % 3 === 0 ? 2 : 1;
    const lines = Array.from({ length: itemCount }, (_, j) => ({
      statementInvoiceId: n + 1,
      sectionId: 1 + (j % 3),
      sectionName: ["الكهرباء", "السباكة", "الدهان"][j % 3],
      itemName: [
        "كابل كهربائي نحاسي",
        "خلاط مغسلة",
        "دهان داخلي أبيض",
        "قاطع كهربائي ثنائي",
        "محبس مياه",
        "معجون حوائط",
      ][j % 6],
      purchaseUnit: "قطعة",
      unitCost: "100.0000",
      receivedQuantity: "2.000",
      lineTotal: "230.00",
      taxAmount: "30.00",
      requesterName: "مقدم الطلب",
      recipients:
        j % 2
          ? { people: [], label: "لم يُصرف", incomplete: false }
          : {
              people: [
                { name: "محمد", quantity: 1, unit: "قطعة" },
                { name: "خالد", quantity: 1, unit: "قطعة" },
              ],
              label: null,
              incomplete: false,
            },
    }));
    return {
      id: n + 1,
      invoiceNumber: String(15016 + n),
      receiptNumber: "RCV-2027-" + (100000 + n),
      invoiceDate: "2027-01-04",
      vendorName: "مؤسسة التوريدات النموذجية",
      vendorTaxNumber: "310000000000003",
      attachmentId: n + 1,
      itemCount,
      lines,
      subtotal: money(20000 * itemCount),
      taxAmount: money(3000 * itemCount),
      grandTotal: money(23000 * itemCount),
    };
  });
  const total = invoices.reduce((n, i) => n + i.itemCount, 0);
  const refunds = withRefunds
    ? [
        {
          returnNumber: "RTN-0001",
          refundReference: "CR-100",
          originalInvoiceId: 1,
          statementCode: "D01-27-002",
          invoiceNumber: "15016",
          deductionAmount: "-115.00",
          returnedUnit: "قطعة",
          returnedQuantity: "1",
          sectionName: "الكهرباء",
          itemName: "كابل كهربائي نحاسي",
          attachmentId: 501,
        },
        {
          returnNumber: "RTN-0002",
          refundReference: "CR-102",
          originalInvoiceId: 99,
          statementCode: "D01-27-001",
          invoiceNumber: "13952",
          deductionAmount: "-35.75",
          returnedUnit: "كيس",
          returnedQuantity: "1",
          sectionName: "الدهان",
          itemName: "معجون حوائط",
          attachmentId: 502,
        },
      ]
    : [];
  return {
    invoices,
    refunds,
    statement: {
      id: 2,
      statementCode: "D01-27-002",
      statementDate: "2027-01-05",
      issuedAt: "2027-01-05 12:00:00.000",
      delegateId: 5,
      delegateName: "مندوب تجريبي",
      preparedByName: "مستخدم تجريبي",
      invoiceCount: count,
      returnCount: refunds.length,
      subtotal: money(20000 * total),
      taxAmount: money(3000 * total),
      grandTotal: money(23000 * total),
      returnsTotal: withRefunds ? "-150.75" : "0.00",
      netTotal: money(23000 * total - (withRefunds ? 15075 : 0)),
      notes: "نموذج توضيحي ببيانات افتراضية للاختبار فقط.",
    },
  };
}
