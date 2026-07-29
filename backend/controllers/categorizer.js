class Categorizer {
  constructor() {
    // Transfer detection — production standard (NEFT/RTGS/IMPS/self-transfer)
    this.transferPatterns = [
      /\bneft\b/i, /\brtgs\b/i, /\bimps\b/i,
      /\bself\s+transfer\b/i, /\bown\s+account\b/i,
      /\bfund\s+transfer\b/i, /\binter\s+bank\b/i,
      /transfer\s+to\s+/i, /transfer\s+from\s+/i,
      /trf\s+to\b/i, /trf\s+frm\b/i,
      /\bclg\s+\d/i,                      // cheque clearing
      /by\s+transfer/i, /by\s+clg/i
    ];

    // Bank-specific regex patterns (Indian UPI/bank descriptions)
    this.bankPatterns = {
      'Meals & Entertainment': [
        /annapoorna/i, /thatha.*tea/i, /\bmess\b/i, /restaurant/i, /cafe/i,
        /\bfood\b/i, /bakery/i, /pizza/i, /biryani/i, /ayyoob/i,
        /loyal.*bazzar/i, /swiggy/i, /zomato/i, /starbucks/i,
        /dominos/i, /kfc\b/i, /mcdonalds/i, /subway\b/i, /haldirams/i
      ],
      'Travel': [
        /\buber\b/i, /\bola\b/i, /\bauto\b/i, /\btaxi\b/i, /\bflight\b/i,
        /railway/i, /\bbus\b/i, /redbus/i, /state.*transport/i, /irctc/i,
        /\brapido\b/i, /blablacar/i, /petrol\b/i, /\bfuel\b/i, /\btoll\b/i
      ],
      'Utilities': [
        /electricity/i, /\bpower\b/i, /\bwater\b/i, /internet/i, /broadband/i,
        /\bbill\b/i, /\blic\b/i, /\bbes\b/i, /tangedco/i, /airtel/i,
        /jio\b/i, /vodafone/i, /bsnl/i, /\bbsnl\b/i, /recharge/i
      ],
      'Office Supplies': [
        /office/i, /supplies/i, /stationar/i, /\bpen\b/i, /\bpaper\b/i
      ],
      'Equipment': [
        /laptop/i, /computer/i, /monitor/i, /keyboard/i, /\bphone\b/i,
        /mobile/i, /\bdevice\b/i, /headphone/i, /tablet/i, /\bcpu\b/i
      ],
      'Salaries': [
        /salary/i, /payroll/i, /\bwage\b/i, /\bstaff\b/i, /employee/i,
        /reimburs/i, /stipend/i
      ],
      'Software/Subscriptions': [
        /google/i, /subscription/i, /software/i, /\bapp\b/i, /\blicense\b/i,
        /netflix/i, /spotify/i, /adobe/i, /microsoft/i, /amazon.*prime/i,
        /hotstar/i, /github/i, /dropbox/i, /notion/i
      ],
      'Shopping': [
        /amazon/i, /flipkart/i, /myntra/i, /meesho/i, /snapdeal/i,
        /nykaa/i, /ajio/i, /tatacliq/i
      ],
      'Healthcare': [
        /pharmacy/i, /medical/i, /hospital/i, /clinic/i, /doctor/i,
        /apollo/i, /medplus/i, /netmeds/i, /1mg/i
      ]
    };

    // Simple keyword rules (fallback)
    this.rules = {
      'Bank Fees': ['fee', 'charge', 'interest', 'overdraft', 'bank charge', 'annual charge', 'maintenance'],
      'Meals & Entertainment': ['restaurant', 'starbucks', 'cafe', 'delivery', 'doordash', 'grubhub',
        'pizza', 'mess', 'food', 'zomato', 'swiggy', 'biryani', 'lunch', 'dinner', 'breakfast', 'bakery'],
      'Travel': ['uber', 'lyft', 'airline', 'airbnb', 'booking', 'flight', 'taxi', 'transit',
        'railway', 'train', 'bus', 'parking', 'petrol', 'fuel', 'toll', 'auto', 'ola', 'redbus'],
      'Office Supplies': ['office', 'staples', 'supplies', 'pen', 'paper', 'desk', 'notebook', 'stationery'],
      'Equipment': ['laptop', 'monitor', 'keyboard', 'mouse', 'computer', 'printer', 'scanner',
        'hard drive', 'usb', 'router', 'tablet', 'phone', 'mobile'],
      'Software/Subscriptions': ['subscription', 'software', 'adobe', 'microsoft', 'slack', 'zoom',
        'aws', 'google', 'github', 'monthly', 'annual', 'yearly'],
      'Utilities': ['electric', 'water', 'gas', 'internet', 'broadband', 'wifi', 'lic', 'insurance', 'bill'],
      'Marketing': ['ads', 'advertising', 'facebook', 'google ads', 'social', 'campaign'],
      'Client Reimbursements': ['reimbursement', 'refund', 'return', 'reversal', 'adjusted'],
      'Salaries': ['salary', 'payroll', 'wage', 'employee', 'staff']
    };
  }

  isTransfer(description) {
    return this.transferPatterns.some(p => p.test(description));
  }

  // userRules: array of { pattern_text, pattern_type, category_name, is_active }
  categorizeTransaction(description, amount, userRules = []) {
    if (!description) return null;

    // 1. User's custom rules — HIGHEST priority so explicit rules always win,
    //    even over transfer-detection (e.g. a tax-refund NEFT the user wants
    //    mapped to "Client Reimbursements" rather than "Fund Transfer").
    for (const rule of userRules) {
      if (!rule.is_active) continue;
      try {
        const matched = rule.pattern_type === 'regex'
          ? new RegExp(rule.pattern_text, 'i').test(description)
          : description.toLowerCase().includes(rule.pattern_text.toLowerCase());
        if (matched) return rule.category_name;
      } catch {
        // Invalid regex — skip silently
      }
    }

    // 2. Transfer detection (NEFT/RTGS/IMPS/self-transfer)
    if (this.isTransfer(description)) return 'Fund Transfer';

    // 3. Bank-specific regex patterns
    for (const [category, patterns] of Object.entries(this.bankPatterns)) {
      if (patterns.some(p => p.test(description))) return category;
    }

    // 4. Generic keyword rules
    const lower = description.toLowerCase();
    for (const [category, keywords] of Object.entries(this.rules)) {
      if (keywords.some(kw => lower.includes(kw))) return category;
    }

    return null;
  }

  async bulkCategorize(transactions, userRules = []) {
    return transactions.map(txn => ({
      ...txn,
      suggestedCategory: this.categorizeTransaction(txn.description, txn.amount, userRules)
    }));
  }

  getCategories() {
    return Object.keys(this.rules);
  }
}

module.exports = new Categorizer();
