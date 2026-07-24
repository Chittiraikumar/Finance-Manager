class Categorizer {
  constructor() {
    this.rules = {
      // Banking & Finance
      'Bank Fees': ['fee', 'charge', 'interest', 'overdraft', 'bank charge', 'annual charge', 'maintenance'],

      // Meals & Entertainment
      'Meals & Entertainment': [
        'restaurant', 'starbucks', 'cafe', 'delivery', 'doordash', 'uber eats', 'grubhub', 'pizza',
        'mess', 'food', 'zomato', 'swiggy', 'biryani', 'hotel', 'lunch', 'dinner', 'breakfast', 'bakery'
      ],

      // Travel & Transportation
      'Travel': [
        'uber', 'lyft', 'airline', 'hotel', 'airbnb', 'booking', 'flight', 'taxi', 'transit',
        'railway', 'train', 'bus', 'parking', 'petrol', 'fuel', 'toll', 'auto', 'ola', 'redbus'
      ],

      // Office & Business
      'Office Supplies': [
        'office', 'staples', 'supplies', 'pen', 'paper', 'desk', 'notebook', 'printshop', 'xerox', 'stationery'
      ],

      // Equipment & Technology
      'Equipment': [
        'laptop', 'monitor', 'keyboard', 'mouse', 'desk', 'chair', 'computer', 'printer',
        'scanner', 'hard drive', 'usb', 'cables', 'router', 'modem', 'tablet', 'phone', 'mobile'
      ],

      // Software & Subscriptions
      'Software/Subscriptions': [
        'subscription', 'software', 'app', 'license', 'adobe', 'microsoft', 'slack', 'zoom',
        'gmail', 'aws', 'google', 'github', 'heroku', 'cloudflare', 'monthly', 'annual', 'yearly'
      ],

      // Utilities & Services
      'Utilities': [
        'electric', 'water', 'gas', 'internet', 'phone', 'power', 'electricity', 'broadband',
        'wifi', 'lic', 'insurance', 'netmetering', 'bill'
      ],

      // Marketing & Advertising
      'Marketing': [
        'ads', 'advertising', 'facebook', 'google ads', 'social', 'campaign', 'influencer', 'promotion'
      ],

      // Client/Business Payments
      'Client Reimbursements': [
        'reimbursement', 'refund', 'return', 'credit', 'reversal', 'adjusted', 'correction'
      ],

      // Salaries & HR
      'Salaries': [
        'salary', 'payroll', 'wage', 'payment', 'employee', 'staff', 'hr'
      ]
    };

    // Bank-specific patterns for UPI and bank transfers (Indian banks)
    this.bankPatterns = {
      'Meals & Entertainment': [
        /annapoorna/i, /thatha.*tea/i, /mess/i, /restaurant/i, /cafe/i, /food/i, /bakery/i,
        /pizza/i, /biryani/i, /hotel/i, /ayyoob/i, /loyal.*bazzar/i
      ],
      'Travel': [
        /uber/i, /ola/i, /auto/i, /taxi/i, /flight/i, /railway/i, /bus/i, /redbus/i,
        /state.*transport/i, /avenue.*supermart/i
      ],
      'Utilities': [
        /electricity/i, /power/i, /water/i, /internet/i, /broadband/i, /bill/i
      ],
      'Office Supplies': [
        /office/i, /supplies/i, /stationary/i, /pen/i, /paper/i
      ],
      'Equipment': [
        /laptop/i, /computer/i, /monitor/i, /keyboard/i, /phone/i, /mobile/i, /device/i
      ],
      'Salaries': [
        /salary/i, /payroll/i, /wage/i, /staff/i, /employee/i, /reimburs/i
      ],
      'Software/Subscriptions': [
        /google/i, /subscription/i, /software/i, /app/i, /license/i
      ]
    };
  }

  categorizeTransaction(description, amount) {
    if (!description) return null;

    const lowerDesc = description.toLowerCase();

    // Check bank-specific patterns first
    for (const [category, patterns] of Object.entries(this.bankPatterns)) {
      if (patterns.some(pattern => pattern.test(description))) {
        return category;
      }
    }

    // Check standard keyword rules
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

  // Get all available categories
  getCategories() {
    return Object.keys(this.rules);
  }
}

module.exports = new Categorizer();
