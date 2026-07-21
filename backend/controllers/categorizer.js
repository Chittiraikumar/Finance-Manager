class Categorizer {
  constructor() {
    this.rules = {
      'Office Supplies': ['office', 'staples', 'amazon', 'supplies', 'pen', 'paper', 'desk'],
      'Travel': ['uber', 'lyft', 'airline', 'hotel', 'airbnb', 'booking', 'flight', 'taxi', 'transit'],
      'Meals & Entertainment': ['restaurant', 'starbucks', 'cafe', 'delivery', 'doordash', 'uber eats', 'grubhub', 'pizza'],
      'Equipment': ['laptop', 'monitor', 'keyboard', 'mouse', 'desk', 'chair', 'computer'],
      'Utilities': ['electric', 'water', 'gas', 'internet', 'phone', 'power'],
      'Marketing': ['ads', 'advertising', 'facebook', 'google ads', 'social', 'campaign'],
      'Bank Fees': ['fee', 'charge', 'interest', 'overdraft', 'bank'],
      'Software/Subscriptions': ['subscription', 'software', 'app', 'license', 'adobe', 'microsoft', 'slack'],
      'Client Reimbursements': ['reimbursement', 'refund', 'return'],
      'Salaries': ['salary', 'payroll', 'wage', 'payment', 'employee']
    };
  }

  categorizeTransaction(description, amount) {
    if (!description) return null;

    const lowerDesc = description.toLowerCase();

    for (const [category, keywords] of Object.entries(this.rules)) {
      if (keywords.some(keyword => lowerDesc.includes(keyword))) {
        return category;
      }
    }

    return null;
  }

  async bulkCategorize(transactions) {
    return transactions.map(txn => ({
      ...txn,
      suggestedCategory: this.categorizeTransaction(txn.description, txn.amount)
    }));
  }
}

module.exports = new Categorizer();
