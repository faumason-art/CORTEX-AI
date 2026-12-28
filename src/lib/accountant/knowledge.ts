import { NZ_SOURCES } from "./tax-nz";
import type {
  AccountingDiscipline,
  DisciplineId,
  KnowledgeEntry,
} from "./types";

export const DISCIPLINES: AccountingDiscipline[] = [
  {
    id: "financial",
    numeral: "01",
    name: "Financial Accounting",
    description:
      "Recording, classifying and reporting transactions through double-entry bookkeeping and general-purpose financial statements.",
    scope: [
      "Double-entry bookkeeping and the accounting equation",
      "Debits, credits, journals, ledgers and trial balances",
      "Accrual accounting and revenue recognition",
      "Assets, liabilities, equity, income and expenses",
      "Balance sheet, income statement and cash flow statement",
      "Consolidated accounts and business combinations",
    ],
    tools: ["Journal & ledger", "Financial statements", "Accounting intelligence"],
  },
  {
    id: "management",
    numeral: "02",
    name: "Management Accounting",
    description:
      "Internal cost, budget and performance information used to plan, control and make operating decisions.",
    scope: [
      "Cost accounting and cost behaviour",
      "Budgeting, forecasting and variance analysis",
      "Break-even, contribution margin and target profit",
      "Activity-based costing and overhead allocation",
      "Segment and performance reporting",
      "Make-or-buy, limiting factors and relevant costing",
    ],
    tools: ["Calculations", "Accounting intelligence"],
  },
  {
    id: "tax",
    numeral: "03",
    name: "Tax Accounting",
    description:
      "Determining and explaining tax consequences, starting with New Zealand income tax, GST, depreciation and property rules.",
    scope: [
      "Income tax and taxable income",
      "Deductible expenses and timing",
      "GST registration, charging and returns",
      "Depreciation and depreciation recovery",
      "Company, trust and individual tax rates",
      "Residential and commercial property tax concepts",
    ],
    tools: ["Tax intelligence", "Calculations", "Property accounting"],
  },
  {
    id: "corporate",
    numeral: "04",
    name: "Corporate Accounting",
    description:
      "Accounting for companies and groups: equity, distributions, consolidation and related-party reporting.",
    scope: [
      "Company equity and share capital",
      "Dividends, imputation and retained earnings",
      "Group accounts and consolidation",
      "Non-controlling interests and goodwill",
      "Related-party transactions and disclosures",
      "Company financial reporting obligations",
    ],
    tools: ["Financial statements", "Accounting intelligence"],
  },
  {
    id: "audit",
    numeral: "05",
    name: "Auditing and Assurance",
    description:
      "Risk-based verification of financial information, internal controls and the evidence supporting assertions.",
    scope: [
      "Audit risk, materiality and assertions",
      "Internal controls and control deficiencies",
      "Audit evidence and sampling concepts",
      "Reconciliations and error investigation",
      "Ethics and independence",
      "Assurance engagements and reporting",
    ],
    tools: ["Document intelligence", "Calculations", "Financial statements"],
  },
  {
    id: "analysis",
    numeral: "06",
    name: "Advanced Financial Analysis",
    description:
      "Ratio, cash flow, forecasting and investment analysis to evaluate performance, risk and value.",
    scope: [
      "Liquidity, solvency, profitability and efficiency ratios",
      "Working capital and cash conversion analysis",
      "Forecasting and scenario modelling",
      "Sensitivity analysis and decision trees",
      "Net present value (NPV) and internal rate of return (IRR)",
      "Equity and credit analysis",
    ],
    tools: ["Calculations", "Financial statements", "Property accounting"],
  },
  {
    id: "property",
    numeral: "07",
    name: "Property Accounting",
    description:
      "Priority discipline: accounting, tax and cash-flow analysis for property investment, development and portfolios.",
    scope: [
      "Investment property measurement and reporting",
      "Property acquisitions, holding costs and disposals",
      "Rental income, operating expenses and capex",
      "Development accounting, construction costs and financing",
      "Property cash flow, feasibility, NPV and IRR",
      "Portfolio reporting and tax-sensitive review points",
    ],
    tools: ["Property accounting", "Tax intelligence", "Calculations"],
  },
  {
    id: "standards",
    numeral: "08",
    name: "Accounting Standards",
    description:
      "The framework and standards that govern recognition, measurement, presentation and disclosure, with New Zealand adoption context.",
    scope: [
      "NZ IFRS and IFRS standard architecture",
      "The conceptual framework and qualitative characteristics",
      "Accounting policies, estimates and errors",
      "Fair value and present-value measurement concepts",
      "Standards hierarchy and effective dates",
      "First-time adoption and differential reporting tiers",
    ],
    tools: ["Accounting research", "Knowledge library"],
  },
  {
    id: "reporting",
    numeral: "09",
    name: "Financial Reporting",
    description:
      "Presenting decision-useful financial statements and communicating judgments, comparatives and limitations.",
    scope: [
      "Statement of financial position and performance",
      "Statement of cash flows and reconciliation",
      "Changes in equity and other comprehensive income",
      "Notes, accounting policies and critical judgments",
      "Going concern and subsequent events",
      "Annual reports and management commentary",
    ],
    tools: ["Financial statements", "Accounting research", "Document intelligence"],
  },
  {
    id: "business",
    numeral: "10",
    name: "Business Accounting",
    description:
      "Operational accounting for small businesses and property entities, linking bookkeeping to tax compliance and cash management.",
    scope: [
      "Bookkeeping and record retention",
      "Working capital and cash management",
      "Entity structure and ownership accounting",
      "Budgets, cash flow projections and payroll concepts",
      "Financial controls and segregation of duties",
      "Lender and stakeholder reporting",
    ],
    tools: ["Journal & ledger", "Calculations", "Document intelligence"],
  },
];

const taxSources = [NZ_SOURCES.irdRates, NZ_SOURCES.irdGst, NZ_SOURCES.irdInterest, NZ_SOURCES.irdRental, NZ_SOURCES.irdDepreciation, NZ_SOURCES.legislation];

export const KNOWLEDGE_ENTRIES: KnowledgeEntry[] = [
  {
    id: "ke-double-entry",
    discipline: "financial",
    title: "Double-entry bookkeeping and the accounting equation",
    explanation:
      "Every transaction is recorded with equal debits and credits so that the accounting equation — Assets = Liabilities + Equity — remains in balance. Debits increase assets and expenses (and reduce liabilities, equity and income); credits do the opposite.",
    keyPoints: [
      "Each journal entry must have equal total debits and credits.",
      "The trial balance proves arithmetic equality, not that transactions are correct or complete.",
      "A balanced trial balance can still hide omitted, duplicated or misclassified entries.",
      "Assets are resources controlled from past events; liabilities are present obligations; equity is the residual interest.",
      "Income increases equity; expenses and dividends reduce it.",
    ],
    treatment:
      "Record the economic substance of each transaction in the general journal, post to ledger accounts, extract a trial balance and map accounts into the primary statements.",
    example:
      "A bank loan of $40,000 received in cash: debit Cash $40,000; credit Bank loan $40,000. Assets and liabilities each increase by the same amount.",
    standards: ["The Conceptual Framework for Financial Reporting", "NZ IAS 1 Presentation of Financial Statements"],
    sources: [NZ_SOURCES.xrb, NZ_SOURCES.ifrs],
    evidence: "CORROBORATED",
  },
  {
    id: "ke-accrual-revenue",
    discipline: "financial",
    title: "Accrual accounting and revenue recognition",
    explanation:
      "Accrual accounting recognises transactions when the economic event occurs, not necessarily when cash moves. Revenue is recognised when a promise to a customer is satisfied by transferring control of a good or service.",
    keyPoints: [
      "Identify the contract and the distinct performance obligations.",
      "Determine and allocate the transaction price, including variable consideration constraints.",
      "Recognise revenue when (or as) each performance obligation is satisfied.",
      "Accrue expenses and revenues at the reporting date, including prepayments and accruals.",
      "Cash receipt alone does not establish revenue; a deposit can be a liability.",
    ],
    treatment:
      "Apply the five-step revenue model and record accruals, deferrals and contract liabilities appropriately. For New Zealand entities, NZ IFRS 15 applies to most contracts with customers.",
    example:
      "Rent invoiced for the coming month is recognised over the period the property is made available, with the invoice recorded as a receivable rather than immediate revenue if the service period has not started.",
    standards: ["NZ IFRS 15 Revenue from Contracts with Customers", "The Conceptual Framework"],
    sources: [NZ_SOURCES.xrb, NZ_SOURCES.ifrs],
    evidence: "INDICATIVE",
    limitations: ["Contract terms, collectability and variable consideration require case-specific analysis."],
  },
  {
    id: "ke-inventory",
    discipline: "financial",
    title: "Inventory measurement and the lower of cost and net realisable value",
    explanation:
      "Inventories are assets held for sale in the ordinary course of business, in production, or as materials and supplies. They are measured at the lower of cost and net realisable value (NRV).",
    keyPoints: [
      "Cost includes purchase cost, conversion cost and other costs to bring inventory to its present location and condition.",
      "Cost formulas include specific identification, FIFO and weighted average cost; LIFO is not permitted under NZ IFRS.",
      "Write inventory down to NRV when selling price less costs to complete and sell is below cost.",
      "For property developers, land and development work in progress are typically inventory, not investment property.",
      "Borrowing costs that take a qualifying asset a substantial period to get ready may be capitalised under NZ IAS 23.",
    ],
    treatment:
      "Assign costs using a permitted formula, test for impairment / NRV at each reporting date and expense the carrying amount when the related revenue is recognised.",
    standards: ["NZ IAS 2 Inventories", "NZ IAS 23 Borrowing Costs"],
    sources: [NZ_SOURCES.xrb, NZ_SOURCES.ifrs],
    evidence: "CORROBORATED",
  },
  {
    id: "ke-ppe",
    discipline: "financial",
    title: "Property, plant and equipment",
    explanation:
      "Property, plant and equipment (PPE) are tangible items held for use in operations, rental to others, or administrative purposes, expected to be used for more than one period. They are initially measured at cost and subsequently at cost or revaluation under the accounting policy chosen.",
    keyPoints: [
      "Capitalise acquisition cost and directly attributable costs, including testing and initial delivery.",
      "Depreciation allocates the depreciable amount over useful life; residual value and life must be reviewed.",
      "If the revaluation model is used, revaluations need regularity and the whole class is revalued.",
      "Impairment testing applies where indicators exist; recoverable amount is the higher of fair value less costs of disposal and value in use.",
      "Repairs are expensed; replacements that improve future benefits may be capitalised.",
    ],
    treatment:
      "Determine whether expenditure meets asset recognition criteria, capitalise directly attributable costs, depreciate systematically and test for impairment.",
    standards: ["NZ IAS 16 Property, Plant and Equipment", "NZ IAS 36 Impairment of Assets"],
    sources: [NZ_SOURCES.xrb, NZ_SOURCES.ifrs],
    evidence: "CORROBORATED",
  },
  {
    id: "ke-leases",
    discipline: "financial",
    title: "Lease accounting (lessee)",
    explanation:
      "Under NZ IFRS 16, most lessee leases are recognised on balance sheet as a right-of-use asset and a lease liability measured at the present value of future lease payments, with depreciation and interest recognised separately.",
    keyPoints: [
      "Lease payments are discounted at the interest rate implicit in the lease or the lessee's incremental borrowing rate.",
      "Short-term leases (up to 12 months) and low-value asset leases have optional simplified recognition.",
      "The lease liability is remeasured when key terms, rates or assessments change.",
      "Lessor accounting and property leases may have different recognition, including sale-and-leaseback rules.",
      "Lease obligations are relevant when calculating net debt and enterprise value.",
    ],
    treatment:
      "Identify whether a contract conveys the right to control the use of an identified asset, measure the lease liability and right-of-use asset, then recognise depreciation and interest over the lease term.",
    standards: ["NZ IFRS 16 Leases", "IFRS 16 Leases"],
    sources: [NZ_SOURCES.xrb, NZ_SOURCES.ifrs],
    evidence: "INDICATIVE",
    limitations: ["This overview does not cover lessor accounting or all practical expedients."],
  },
  {
    id: "ke-consolidation",
    discipline: "corporate",
    title: "Group accounts and consolidation",
    explanation:
      "A parent controls an investee when it has power over the investee, exposure or rights to variable returns, and the ability to use its power to affect those returns. Generally, all controlled subsidiaries are consolidated line by line.",
    keyPoints: [
      "Control assessment drives consolidation under NZ IFRS 10.",
      "Eliminate intragroup balances, transactions, income and expenses.",
      "Non-controlling interest is presented within equity, separate from parent owners.",
      "Goodwill is recognised on acquisition and tested for impairment at least annually, or more often if an indicator exists.",
      "Uniform accounting policies and reporting dates are aligned for group statements.",
    ],
    treatment:
      "Assess control, measure identifiable assets acquired and liabilities assumed, eliminate intragroup activity and attribute profit and equity between owners and NCI.",
    standards: ["NZ IFRS 10 Consolidated Financial Statements", "NZ IFRS 3 Business Combinations"],
    sources: [NZ_SOURCES.xrb, NZ_SOURCES.ifrs],
    evidence: "CORROBORATED",
  },
  {
    id: "ke-cvp",
    discipline: "management",
    title: "Cost-volume-profit, contribution margin and break-even",
    explanation:
      "Cost-volume-profit analysis separates fixed and variable costs to show how volume, price and cost affect profit. Contribution margin per unit equals selling price less variable cost per unit.",
    keyPoints: [
      "Contribution margin = sales revenue − all variable costs.",
      "Break-even units = fixed costs ÷ contribution margin per unit.",
      "Break-even revenue = fixed costs ÷ contribution margin ratio.",
      "Target profit units = (fixed costs + target profit) ÷ contribution margin per unit.",
      "Margin of safety = actual or budgeted sales − break-even sales.",
      "Assumes constant selling price, cost behaviour and product mix unless extended.",
    ],
    treatment:
      "Classify costs, calculate contribution per unit and margin ratio, then apply the unit or revenue break-even formula and state the relevant range.",
    example: "Fixed costs $120,000; price $50; variable cost $30. Contribution = $20. Break-even = 6,000 units. At 8,000 units, margin of safety = 2,000 units (25%).",
    standards: [],
    sources: [],
    evidence: "ASSUMED",
    assumptions: ["Fixed and variable cost behaviour remains linear within the relevant range."],
  },
  {
    id: "ke-budget-variance",
    discipline: "management",
    title: "Budgets, flexible budgets and variance analysis",
    explanation:
      "Variance analysis compares actual performance with an appropriate benchmark. A flexible budget flexes budgeted variable costs and revenue to the actual volume before evaluating price and efficiency variances.",
    keyPoints: [
      "Static budget variance = actual result − original budget.",
      "Flexed budget variance isolates unusual volume effects from controllable price and efficiency.",
      "Selling price variance and volume variance explain revenue differences.",
      "Material, labour and overhead variances can be split into price/rate and efficiency components.",
      "A favourable revenue variance can be offset by an unfavourable cost or cash-collection variance.",
      "Investigating a variance should consider whether it is material, recurring and caused by controllable factors.",
    ],
    treatment:
      "Start with the original budget, flex it to actual output or volume, then decompose the remaining difference and explain likely causes before acting.",
    standards: [],
    sources: [],
    evidence: "INDICATIVE",
  },
  {
    id: "ke-abc",
    discipline: "management",
    title: "Activity-based costing and overhead allocation",
    explanation:
      "Activity-based costing (ABC) allocates overheads to products or services using activity pools and cost drivers rather than a single volume-based rate. It can reveal cross-subsidies between simple and complex products.",
    keyPoints: [
      "Identify activities that consume overhead resources.",
      "Group costs into activity pools and select cost drivers.",
      "Calculate pool rates, then assign costs to cost objects using driver activity.",
      "Traditional absorption can over-cost high-volume simple products and under-cost low-volume complex ones.",
      "ABC improves pricing and process decisions but requires judgment and reliable activity data.",
    ],
    treatment:
      "Trace direct costs; allocate overheads through activity pools; calculate cost-driver rates; assign and reconcile total overhead back to the ledger.",
    standards: [],
    sources: [],
    evidence: "INDICATIVE",
  },
  {
    id: "ke-nz-income-tax",
    discipline: "tax",
    title: "New Zealand income tax rates and taxable income",
    explanation:
      "New Zealand taxes residents on worldwide income and non-residents on New Zealand-sourced income. Individuals use a progressive marginal scale; companies pay a flat 28%; trusts are generally taxed at 39% on trustee income.",
    keyPoints: [
      "Individual brackets from 1 April 2025: 10.5% to $15,600; 17.5% to $53,500; 30% to $78,100; 33% to $180,000; 39% above $180,000.",
      "ACC earners' levy of 1.67% applies to liable earnings alongside tax, subject to the statutory annual maximum.",
      "Company tax is a flat 28%; trustee income is generally 39% from 1 April 2025.",
      "Taxable income = assessable income − permitted deductions − losses available.",
      "Rates can change; always check the applicable tax year and residency status.",
      "This workspace is educational and does not replace tax advice.",
    ],
    treatment:
      "Identify the tax year, residency and entity, determine assessable income and deductions, then calculate tax and apply any credits or levies with explicit assumptions.",
    standards: ["Income Tax Act 2007", "Tax Administration Act 1994"],
    sources: taxSources,
    evidence: "CORROBORATED",
    limitations: ["Rates shown reflect the setting from 1 April 2025 and must be checked for the relevant income year."],
  },
  {
    id: "ke-nz-gst",
    discipline: "tax",
    title: "New Zealand GST",
    explanation:
      "GST is a consumption tax set at 15% on most taxable supplies. Registered businesses charge GST on taxable supplies and claim deductions for GST incurred on taxable inputs, with exceptions and adjustments.",
    keyPoints: [
      "GST-exclusive amount × 15% = GST; multiply by 1.15 for GST-inclusive value.",
      "GST-inclusive amount ÷ 1.15 = GST-exclusive value; difference is GST.",
      "Residential rental income is generally exempt; commercial rent is generally standard-rated.",
      "Grst adjustments can arise on mixed-use assets, private use and change of use.",
      "Filing frequency depends on taxable turnover and Inland Revenue settings.",
      "Registration is optional below the $60,000 taxable supplies threshold but mandatory above the applicable threshold.",
    ],
    treatment:
      "Determine whether the supply is taxable, zero-rated, exempt or outside the scope of GST; record GST output and input tax separately and file on the correct return period.",
    standards: ["Goods and Services Tax Act 1985"],
    sources: [NZ_SOURCES.irdGst, NZ_SOURCES.legislation],
    evidence: "VERIFIED",
    limitations: ["No filing deadlines, de minimis exemptions or special adjustment rules are modelled."],
  },
  {
    id: "ke-nz-property-tax",
    discipline: "tax",
    title: "New Zealand residential rental property tax concepts",
    explanation:
      "Residential rental income is taxable. Deductions may include property expenses, interest subject to the interest limitation rules, and depreciation on qualifying assets; losses are ring-fenced to residential rental activity.",
    keyPoints: [
      "From 1 April 2025, interest on most residential investment property is fully deductible, subject to remaining interest limitation rules.",
      "Residential rental losses cannot generally offset other income; they are carried forward.",
      "Residential buildings generally have a 0% depreciation rate; chattels and fit-out may have separate rates.",
      "Ring-fencing applies to the residential rental activity, not necessarily only one property; portfolio aggregation matters.",
      "Bright-line rules and the residential land withholding tax can apply on disposal.",
      "Mixed-use, short-stay, development, land and grandparented transition loans need separate review.",
    ],
    treatment:
      "Determine property type, acquisition date, ownership structure, mixed-use and tax rules for the year, then classify income, deductions, carried-forward losses and terminal tax.",
    standards: ["Income Tax Act 2007", "Bright-line and interest limitation provisions"],
    sources: [NZ_SOURCES.irdInterest, NZ_SOURCES.irdRental, NZ_SOURCES.legislation],
    evidence: "CORROBORATED",
    limitations: ["General overview only. Grandparented transition loans, mixed-use, short-stay and development rules require specific advice."],
  },
  {
    id: "ke-nz-depreciation",
    discipline: "tax",
    title: "Depreciation and capital expenditure",
    explanation:
      "Depreciation distributes the cost of depreciable property over its useful life using Inland Revenue rates and permitted methods. Capital expenditure is generally recorded as an asset and expensed through depreciation rather than deducted immediately.",
    keyPoints: [
      "Depreciable property has a finite useful life and can include buildings, equipment, fit-out and chattels.",
      "Permitted methods include diminishing value and straight line, subject to asset-specific rules.",
      "Residential buildings generally have a 0% rate; separate chattels may qualify.",
      "A depreciation loss can be claimed for an asset used in business or earning income when available.",
      "Disposal can create depreciation recovery, taxed as income.",
      "Repairs and maintenance can be immediately deductible where they do not rebuild or improve the asset.",
    ],
    treatment:
      "Select the correct IRD asset category and rate, apply the permitted method for the use period, record the loss/expense and track accumulated depreciation for recovery on disposal.",
    standards: ["Income Tax Act 2007, subpart EE"],
    sources: [NZ_SOURCES.irdDepreciation, NZ_SOURCES.legislation],
    evidence: "CORROBORATED",
    limitations: ["Use Inland Revenue's depreciation rate finder for the specific asset."],
  },
  {
    id: "ke-equity-dividends",
    discipline: "corporate",
    title: "Share capital, retained earnings and dividends",
    explanation:
      "Share capital records contributions from owners. Retained earnings accumulate profit not distributed. Dividends are distributions to owners and require directors to consider solvency and company law requirements before payment.",
    keyPoints: [
      "Share capital and retained earnings are separate equity components.",
      "Dividends reduce equity when declared and payable; unpaid dividends are a liability.",
      "Imputation credits let New Zealand companies pass tax paid to shareholders; the maximum imputation ratio for 28% tax is 28:72.",
      "Dividends are not always distributions for tax purposes; tax rules can characterise amounts differently.",
      "Lender covenants and solvency tests may restrict distributions even when accounting profit is positive.",
    ],
    treatment:
      "Record the share issue or dividend through equity accounts, track the imputation credit account where relevant and test solvency and distributable-profit requirements.",
    standards: ["New Zealand Companies Act 1993", "Company law dividend rules"],
    sources: [NZ_SOURCES.companiesOffice, NZ_SOURCES.irdImputation],
    evidence: "CORROBORATED",
  },
  {
    id: "ke-related-party",
    discipline: "corporate",
    title: "Related-party transactions and disclosures",
    explanation:
      "Transactions between related parties can occur on terms different from arm's length. Financial statements must disclose related-party relationships, balances, transactions, commitments and key management compensation.",
    keyPoints: [
      "A related party includes entities that control, are controlled by, or share control with the reporting entity, and key management personnel.",
      "Disclosure includes transaction type, amounts, outstanding balances, terms and guarantees.",
      "Price differences from arm's-length terms must be identified and explained.",
      "Tax rules may challenge transfer pricing or recharacterise transactions.",
      "Group intragroup transactions still need elimination in consolidation.",
    ],
    treatment:
      "Identify related parties and transactions, measure and record the transaction, then prepare required disclosures and assess transfer-pricing and tax implications.",
    standards: ["NZ IAS 24 Related Party Disclosures"],
    sources: [NZ_SOURCES.xrb, NZ_SOURCES.companiesOffice],
    evidence: "INDICATIVE",
  },
  {
    id: "ke-audit-risk",
    discipline: "audit",
    title: "Audit risk, assertions and materiality",
    explanation:
      "Audit risk is the risk that the auditor expresses an inappropriate opinion when statements are materially misstated. It is the combination of inherent risk, control risk and detection risk and is assessed at financial-statement and assertion levels.",
    keyPoints: [
      "Assertions include existence, rights and obligations, completeness, accuracy, valuation and allocation, classification and presentation.",
      "Inherent risk is susceptibility to misstatement before controls; control risk is the risk controls fail; detection risk is the auditor's procedures failing to catch it.",
      "Materiality is a matter of judgment; performance materiality is lower than overall materiality.",
      "Risk of material misstatement drives the nature, timing and extent of audit procedures.",
      "The auditor is not the arm of management — management is responsible for the financial statements and controls.",
      "An audit provides reasonable assurance, not absolute assurance.",
    ],
    treatment:
      "Understand the entity and environment, identify risks, set materiality, plan responsive procedures and evaluate uncorrected misstatements against materiality.",
    standards: ["ISA 200", "ISA 315", "ISA 320", "ISA 330", "ISA 700"],
    sources: [NZ_SOURCES.ifac],
    evidence: "CORROBORATED",
    limitations: ["Assurance standards are international and may be applied through New Zealand equivalents; check the applicable version and jurisdiction."],
  },
  {
    id: "ke-internal-controls",
    discipline: "audit",
    title: "Internal controls and reconciliations",
    explanation:
      "Internal control is the process designed to provide reasonable assurance about reliable reporting, effective operations and compliance. Key controls include authorisation, segregation of duties, reconciliations, physical controls and IT controls.",
    keyPoints: [
      "Bank reconciliations compare bank statements with cash records and investigate differences.",
      "Supplier and customer statement reconciliations help identify omissions and errors.",
      "Segregation of duties reduces the risk that one person can initiate, record and conceal a transaction.",
      "Control deficiencies are evaluated by severity and possible misstatement impact, not just whether a control exists on paper.",
      "Automated controls need repeatable logic and access controls.",
      "Preventive and detective controls work together.",
    ],
    treatment:
      "Map risks to controls, test the operating effectiveness of relevant controls, and design substantive procedures where controls are absent or fail.",
    standards: ["ISA 315", "ISA 330", "COSO Internal Control — Integrated Framework"],
    sources: [NZ_SOURCES.ifac],
    evidence: "INDICATIVE",
  },
  {
    id: "ke-ratios",
    discipline: "analysis",
    title: "Financial ratio analysis: liquidity, solvency and profitability",
    explanation:
      "Ratios standardise financial statement relationships so that trends and differences in performance, liquidity, leverage and efficiency can be evaluated. Interpretation needs industry, lifecycle and accounting-policy context.",
    keyPoints: [
      "Liquidity ratios: current, quick and cash ratios; working capital = current assets − current liabilities.",
      "Solvency ratios: debt ratio, equity ratio, debt-to-equity and interest cover.",
      "Profitability ratios: gross, operating, EBITDA and net margins; ROA and ROE.",
      "Efficiency ratios: asset turnover, inventory turnover and days, receivable and payable days, cash conversion cycle.",
      "Free cash flow = operating cash flow − capital expenditure.",
      "Closing balances, seasonality and accounting policy can distort comparisons; seek corroborating evidence.",
    ],
    treatment:
      "Compute from consistent inputs, compare with prior periods, budgets or peers and investigate the business reason behind each outlier before forming conclusions.",
    standards: [],
    sources: [],
    evidence: "VERIFIED",
  },
  {
    id: "ke-npv-irr",
    discipline: "analysis",
    title: "Time value of money: NPV, IRR and sensitivity",
    explanation:
      "NPV discounts all expected cash flows at a required rate of return and measures value created in present-value terms. IRR is the discount rate where NPV equals zero, but can be unreliable for unusual cash-flow patterns.",
    keyPoints: [
      "NPV = Σ [CF_t ÷ (1 + r)^t] for t = 0 to n; accept a conventional project when NPV > 0 at the required return.",
      "IRR is the rate r where NPV(r) = 0; compare with the hurdle rate.",
      "NPV and IRR can rank mutually exclusive projects differently because IRR ignores project scale and reinvestment assumptions.",
      "If cash flows change sign more than once, multiple IRRs or none may exist.",
      "Sensitivity analysis shows which assumptions (rent, costs, interest, growth) change the decision.",
      "Cash flows should be after-tax, incremental, nominal-consistent and include terminal value and tax on disposal.",
    ],
    treatment:
      "Build the incremental after-tax cash-flow timeline, discount at the opportunity cost of capital, compute IRR robustly, and test the decision's sensitivity to key assumptions.",
    standards: [],
    sources: [],
    evidence: "VERIFIED",
  },
  {
    id: "ke-investment-property",
    discipline: "property",
    title: "Investment property and fair value accounting",
    explanation:
      "Investment property is land or a building (or part) held to earn rentals or for capital appreciation, not for use in production, administration or sale in the ordinary course of business. Under NZ IAS 40, an entity applies either the fair value model or cost model consistently.",
    keyPoints: [
      "Property held by a developer for sale is usually inventory, not investment property.",
      "Owner-occupied property is PPE; mixed-use property may need allocation.",
      "Under fair value, changes in value are recognised in profit or loss for the period.",
      "Under the cost model, depreciation and impairment apply and fair value must still be disclosed.",
      "Rental income and operating expenses are recognised separately; direct operating expenses from investment property are expensed except where they generate future benefits.",
      "Valuation judgement and inability to measure fair value reliably are significant reporting risks.",
    ],
    treatment:
      "Classify the property, select and consistently apply the accounting policy, measure at fair value with changes in profit or loss (or cost less depreciation/impairment), and disclose valuation inputs and judgments.",
    standards: ["NZ IAS 40 Investment Property", "NZ IAS 16 Property, Plant and Equipment"],
    sources: [NZ_SOURCES.xrb, NZ_SOURCES.ifrs],
    evidence: "CORROBORATED",
  },
  {
    id: "ke-property-development",
    discipline: "property",
    title: "Development accounting and project cash flow",
    explanation:
      "Property development involves acquiring land, obtaining consents, constructing improvements and selling or holding the completed units. Accounting treatment depends on the entity's business model and whether contracts with buyers transfer control over time or at a point in time.",
    keyPoints: [
      "Land and development work in progress are measured at cost or the applicable inventory/contract standards.",
      "Direct construction costs, consultants, consent fees, interest on qualifying assets and attributable overheads can be capitalised under the relevant policies.",
      "NZ IFRS 15 governs revenue from sale contracts; oxen contracts may be satisfied over time if the criteria are met.",
      "Project cash flow must handle GST, retention, progress payments, loan drawdowns and interest capitalised or expensed.",
      "Feasibility should test cost overruns, delay and sale-price sensitivity; residual land value is a useful cross-check.",
      "Financing costs and cash flow timing can determine viability even where accounting profit is positive.",
    ],
    treatment:
      "Determine whether units are inventory or investment property, accumulate applicable development cost, recognise revenue under NZ IFRS 15 and model project cash flow after tax and financing costs.",
    standards: ["NZ IAS 2 Inventories", "NZ IAS 23 Borrowing Costs", "NZ IFRS 15 Revenue from Contracts with Customers"],
    sources: [NZ_SOURCES.xrb, NZ_SOURCES.ifrs],
    evidence: "INDICATIVE",
    limitations: ["Assumes development for sale; hold-to-lease developments require investment-property analysis."],
  },
  {
    id: "ke-portfolio-reporting",
    discipline: "property",
    title: "Property portfolio reporting and analysis",
    explanation:
      "Portfolio reporting aggregates property cash flows, values, debt and tax positions to show diversification, income sustainability and concentration risk. Metrics should be built from consistent property-level assumptions.",
    keyPoints: [
      "Gross yield = gross rent ÷ total cost or value; net yield = NOI ÷ total cost or value; cap rate = NOI ÷ value.",
      "DSCR = net operating income ÷ total debt service; LVR = debt ÷ total cost or value.",
      "Portfolio leverage and cash flow should reflect interest-only periods, loan maturities, hedging and covenant tests.",
      "Portfolio vacancy and concentration risk belong alongside accounting performance, not just aggregate profit.",
      "Ring-fenced residential rental losses can reduce near-term tax but do not create cash.",
      "Capital growth is unrealised until sale and should not be presented as cash income.",
    ],
    treatment:
      "Aggregate property-level cash flows into a portfolio view, reconcile value and debt, compute yield/DSCR/LVR metrics, and stress-test rent, rates, vacancy and exit value assumptions.",
    standards: ["NZ IAS 40 Investment Property", "NZ IFRS 7 Financial Instruments: Disclosures"],
    sources: [NZ_SOURCES.xrb, NZ_SOURCES.irdRental],
    evidence: "INDICATIVE",
    limitations: ["Assumptions about property values, rents and loan terms are user-supplied unless supported by evidence."],
  },
  {
    id: "ke-standards-framework",
    discipline: "standards",
    title: "NZ IFRS, IFRS and the accounting standards hierarchy",
    explanation:
      "New Zealand entities that report under the Financial Reporting Act framework apply New Zealand equivalents to IFRS (NZ IFRS) under standards issued by the External Reporting Board. For-profit entities generally apply NZ IFRS; different tiers and public-benefit standards exist.",
    keyPoints: [
      "NZ IFRS are issued by the XRB and incorporate IFRS with New Zealand amendments and effective dates.",
      "The Conceptual Framework underpins recognition, measurement and presentation but is not itself a standard.",
      "Accounting policies apply to specific transactions; where no standard is directly applicable, management uses judgment by analogy to similar standards.",
      "Standards change over time; effective dates and transition requirements matter.",
      "Tier 1 and Tier 2 for-profit reporting frameworks apply different disclosure and measurement requirements.",
      "Do not cite a standard without confirming its current version and whether it is adopted in New Zealand.",
    ],
    treatment:
      "Identify the reporting entity, applicable reporting framework and standard, check the effective date and New Zealand amendments, and document how the standard applies to the facts.",
    standards: ["Financial Reporting Act 2013", "NZ IFRS framework"],
    sources: [NZ_SOURCES.xrb, NZ_SOURCES.ifrs, NZ_SOURCES.legislation],
    evidence: "CORROBORATED",
  },
  {
    id: "ke-presentation",
    discipline: "reporting",
    title: "Presentation of financial statements",
    explanation:
      "Financial statements present financial position, performance, changes in equity and cash flows with comparatives. NZ IAS 1 requires fair presentation, accrual accounting, consistency and materiality-based presentation.",
    keyPoints: [
      "Complete set: statement of financial position, statement of profit or loss and OCI, statement of changes in equity, statement of cash flows and notes.",
      "Comparative information for the preceding period is normally required unless a standard allows otherwise.",
      "Offsetting is permitted only where a standard requires or permits it.",
      "Critical judgments and estimation uncertainty require disclosure.",
      "Going concern assessment covers at least 12 months from the reporting date unless management has a different basis.",
      "Adjusting and non-adjusting events after the reporting period require separate treatment.",
    ],
    treatment:
      "Classify assets and liabilities as current or non-current (or by liquidity), present the required statements and notes, and ensure comparatives, disclosures and judgments are consistent with the standards.",
    standards: ["NZ IAS 1 Presentation of Financial Statements", "NZ IAS 8 Accounting Policies", "NZ IAS 10 Events After the Reporting Period"],
    sources: [NZ_SOURCES.xrb, NZ_SOURCES.ifrs],
    evidence: "CORROBORATED",
  },
  {
    id: "ke-cash-flow",
    discipline: "reporting",
    title: "Statement of cash flows",
    explanation:
      "The statement of cash flows explains changes in cash and cash equivalents during the period and classifies cash flows as operating, investing or financing. NZ IAS 7 allows the direct or indirect method for operating cash flows.",
    keyPoints: [
      "Operating cash flows relate to principal revenue-producing activities and exclude investing/financing flows unless specified.",
      "Investing cash flows include asset acquisitions and disposals; financing cash flows include debt, equity and dividends.",
      "Non-cash transactions are excluded from the statement but must be disclosed.",
      "The indirect method reconciles profit to operating cash flow by adjusting for non-cash items and working capital changes.",
      "Positive profit with repeated negative operating cash flow is a warning sign of accrual or working-capital stress.",
      "Cash and cash equivalents are short-term, highly liquid investments subject to insignificant risk of change in value.",
    ],
    treatment:
      "Classify cash flows consistently, present cash at beginning/end of period with reconciliation, and reconcile operating cash flow back to profit under the indirect method.",
    standards: ["NZ IAS 7 Statement of Cash Flows"],
    sources: [NZ_SOURCES.xrb, NZ_SOURCES.ifrs],
    evidence: "CORROBORATED",
  },
  {
    id: "ke-working-capital",
    discipline: "business",
    title: "Working capital, cash management and internal controls",
    explanation:
      "Working capital is the difference between current assets and current liabilities. Managing inventory, receivables and payables affects liquidity and can change financing needs more quickly than reported profit.",
    keyPoints: [
      "Days inventory held + days sales outstanding − days payable outstanding = cash conversion cycle.",
      "Cash flow forecasting should use realistic receipts and payment timings, not only monthly accounting profit.",
      "Fast growth can consume cash through inventory and receivables even while profitable.",
      "Supplier stretching can flatter short-term cash but strain relationships and create liabilities.",
      "Regular bank, supplier and client reconciliations are foundational controls.",
      "Cash flow facilities, covenants and security should be understood before relying on them.",
    ],
    treatment:
      "Project receipts and payments, monitor lead indicators, set targets for receivable and inventory days, and use a rolling cash-flow forecast for decisions.",
    standards: [],
    sources: [],
    evidence: "INDICATIVE",
  },
];

export const KNOWLEDGE_BY_DISCIPLINE: Record<DisciplineId, KnowledgeEntry[]> = DISCIPLINES.reduce(
  (acc, discipline) => {
    acc[discipline.id] = KNOWLEDGE_ENTRIES.filter((entry) => entry.discipline === discipline.id);
    return acc;
  },
  {} as Record<DisciplineId, KnowledgeEntry[]>,
);

export function getDiscipline(id: DisciplineId): AccountingDiscipline | undefined {
  return DISCIPLINES.find((d) => d.id === id);
}

export function searchKnowledge(query: string): KnowledgeEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return KNOWLEDGE_ENTRIES;
  const terms = q.split(/\s+/).filter(Boolean);
  return KNOWLEDGE_ENTRIES.map((entry) => {
    const haystack = [
      entry.title,
      entry.explanation,
      entry.treatment,
      entry.discipline,
      ...entry.keyPoints,
      ...entry.standards,
    ]
      .join(" ")
      .toLowerCase();
    const score = terms.reduce((total, term) => total + (haystack.includes(term) ? 1 : 0), 0);
    return { entry, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.entry);
}
