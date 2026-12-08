// The exact words of the law that BriefReady's contract checks rely on. Every rule and
// calculation points at entries here by id, so any number we show can be
// traced back to the text it comes from.
//
// verified: false = "pending legal review". India Code blocks automated
// access. Re-checked on 19 Nov 2026 against official copies
// (see the dates on each source below). Earlier quotes come from: the MSMED Act as enacted (Gazette of India,
// 16 June 2006); Indian Kanoon bare-act pages for the Contract Act and the
// Copyright Act (2012 changes cross-checked against the amending Act on WIPO
// Lex). Before setting verified: true, a person must compare each quote with
// the India Code text, and a lawyer must confirm our reading.

export type LawSource = {
  id: string;
  act: string;
  section: string;
  quote: string; // verbatim
  url: string;
  checkedOn: string; // YYYY-MM-DD
  verified: boolean;
  note?: string;
};

const MSMED = "Micro, Small and Medium Enterprises Development Act, 2006";
// The Gazette of 16 June 2006, as hosted by DC-MSME (central government).
// Switched from the Delhi Industries copy on 19 Nov 2026 (docs/research/
// checked by hand: the quotes match this copy word for word).
const MSMED_GAZETTE = "https://www.dcmsme.gov.in/MSMED2006.pdf";
const ITA_2025 = "Income-tax Act, 2025 (No. 30 of 2025)";
const ITA_2025_GAZETTE = "https://egazette.gov.in/WriteReadData/2025/265620.pdf";
const COPYRIGHT_OFFICE = "https://copyright.gov.in/Documents/Copyright_Act_1957.pdf";

export const LAW_SOURCES = {
  "MSMED-2b": {
    id: "MSMED-2b",
    act: MSMED,
    section: "s.2(b)",
    quote:
      "\"appointed day\" means the day following immediately after the expiry of the period of fifteen days from the day of acceptance or the day of deemed acceptance of any goods or any services by a buyer from a supplier.",
    url: MSMED_GAZETTE,
    checkedOn: "2026-11-16",
    verified: false,
  },
  "MSMED-2b-expl": {
    id: "MSMED-2b-expl",
    act: MSMED,
    section: "s.2(b), Explanation",
    quote:
      "(i) \"the day of acceptance\" means,— (a) the day of the actual delivery of goods or the rendering of services; or (b) where any objection is made in writing by the buyer regarding acceptance of goods or services within fifteen days from the day of the delivery of goods or the rendering of services, the day on which such objection is removed by the supplier; (ii) \"the day of deemed acceptance\" means, where no objection is made in writing by the buyer regarding acceptance of goods or services within fifteen days from the day of the delivery of goods or the rendering of services, the day of the actual delivery of goods or the rendering of services;",
    url: MSMED_GAZETTE,
    checkedOn: "2026-11-16",
    verified: false,
    note: "So 'acceptance' is normally the delivery date, not the day the client approves the work or accepts the deal.",
  },
  "MSMED-2n": {
    id: "MSMED-2n",
    act: MSMED,
    section: "s.2(n)",
    quote:
      "\"supplier\" means a micro or small enterprise, which has filed a memorandum with the authority referred to in sub-section (1) of section 8, and includes— [NSIC, State SIDCs and bodies selling MSE goods]",
    url: MSMED_GAZETTE,
    checkedOn: "2026-11-16",
    verified: false,
    note: "Only micro and small suppliers are protected. Whether Udyam registration counts as the 'memorandum' is pending legal review.",
  },
  "MSMED-15": {
    id: "MSMED-15",
    act: MSMED,
    section: "s.15",
    quote:
      "Where any supplier supplies any goods or renders any services to any buyer, the buyer shall make payment therefor on or before the date agreed upon between him and the supplier in writing or, where there is no agreement in this behalf, before the appointed day: Provided that in no case the period agreed upon between the supplier and the buyer in writing shall exceed forty-five days from the day of acceptance or the day of deemed acceptance.",
    url: MSMED_GAZETTE,
    checkedOn: "2026-11-16",
    verified: false,
    note: "Our reading: a written term longer than 45 days is treated as 45 days. Another reading (term invalid, so the 15-day rule applies) is pending legal review.",
  },
  "MSMED-16": {
    id: "MSMED-16",
    act: MSMED,
    section: "s.16",
    quote:
      "Where any buyer fails to make payment of the amount to the supplier, as required under section 15, the buyer shall, notwithstanding anything contained in any agreement between the buyer and the supplier or in any law for the time being in force, be liable to pay compound interest with monthly rests to the supplier on that amount from the appointed day or, as the case may be, from the date immediately following the date agreed upon, at three times of the bank rate notified by the Reserve Bank.",
    url: MSMED_GAZETTE,
    checkedOn: "2026-11-16",
    verified: false,
  },
  "MSMED-17": {
    id: "MSMED-17",
    act: MSMED,
    section: "s.17",
    quote:
      "For any goods supplied or services rendered by the supplier, the buyer shall be liable to pay the amount with interest thereon as provided under section 16.",
    url: MSMED_GAZETTE,
    checkedOn: "2026-11-18",
    verified: false,
  },
  "MSMED-18-1": {
    id: "MSMED-18-1",
    act: MSMED,
    section: "s.18(1)",
    quote:
      "Notwithstanding anything contained in any other law for the time being in force, any party to a dispute may, with regard to any amount due under section 17, make a reference to the Micro and Small Enterprises Facilitation Council.",
    url: MSMED_GAZETTE,
    checkedOn: "2026-11-18",
    verified: false,
  },
  "ICA-27": {
    id: "ICA-27",
    act: "Indian Contract Act, 1872",
    section: "s.27",
    quote:
      "Every agreement by which any one is restrained from exercising a lawful profession, trade or business of any kind, is to that extent void. Exception 1.—Saving of agreement not to carry on business of which goodwill is sold.—One who sells the goodwill of a business may agree with the buyer to refrain from carrying on a similar business, within specified local limits, so long as the buyer, or any person deriving title to the goodwill from him, carries on a like business therein, provided that such limits appear to the Court reasonable, regard being had to the nature of the business.",
    url: "https://indiankanoon.org/doc/1431516/",
    checkedOn: "2026-11-16",
    verified: false,
    note: "Case law: restraints that run beyond the contract's term are void: Percept D'Mark (India) Pvt Ltd v Zaheer Khan, (2006) 4 SCC 227 (https://indiankanoon.org/doc/571375/), following Superintendence Co. of India v Krishan Murgai, (1981) 2 SCC 246. Restraints during the contract can be valid (Niranjan Shankar Golikari v Century Spinning, 1967).",
  },
  "ICA-74": {
    id: "ICA-74",
    act: "Indian Contract Act, 1872",
    section: "s.74",
    quote:
      "When a contract has been broken, if a sum is named in the contract as the amount to be paid in case of such breach, or if the contract contains any other stipulation by way of penalty, the party complaining of the breach is entitled, whether or not actual damage or loss is proved to have been caused thereby, to receive from the party who has broken the contract reasonable compensation not exceeding the amount so named or, as the case may be, the penalty stipulated for.",
    url: "https://indiankanoon.org/doc/1941714/",
    checkedOn: "2026-11-16",
    verified: false,
    note: "Case law: Kailash Nath Associates v DDA, Civil Appeal 193 of 2015, decided 9 Jan 2015 (https://api.sci.gov.in/jonew/judis/42243.pdf), para 43: only reasonable compensation, with the named amount as the upper limit; damage or loss is a sine qua non, except where it is difficult or impossible to prove.",
  },
  // Third paragraph only: drives the client's optional s.55 notice tick (intends to claim
  // compensation for the delay) when accepting a late delivery
  // (routes/client.ts answerDelivery). Text read on Indian Kanoon 20 Nov 2026.
  "ICA-55-3": {
    id: "ICA-55-3",
    act: "Indian Contract Act, 1872",
    section: "s.55, third paragraph (Effect of acceptance of performance at time other than that agreed upon)",
    quote:
      "If, in case of a contract voidable on account of the promisor's failure to perform his promise at the time agreed, the promisee accepts performance of such promise at any time other than that agreed, the promisee cannot claim compensation for any loss occasioned by the non-performance of the promise at the time agreed, unless, at the time of such acceptance he gives notice to the promisor of his intention to do so.",
    url: "https://indiankanoon.org/doc/679619/",
    checkedOn: "2026-11-20",
    verified: false,
    note: "Applies where the contract was voidable for the delay, i.e. time was of the essence (s.55, first paragraph). Whether time was of the essence, and whether any loss can be claimed, is for the parties or a court, never decided by BriefReady. General information, not legal advice.",
  },
  "CRA-17": {
    id: "CRA-17",
    act: "Copyright Act, 1957",
    section: "s.17, opening words and provisos (b), (c)",
    quote:
      "Subject to the provisions of this Act, the author of a work shall be the first owner of the copyright therein: Provided that— ... (b) subject to the provisions of clause (a), in the case of a photograph taken, or a painting or portrait drawn, or an engraving or a cinematograph film made, for valuable consideration at the instance of any person, such person shall, in the absence of any agreement to the contrary, be the first owner of the copyright therein; (c) in the case of a work made in the course of the author's employment under a contract of service or apprenticeship, to which clause (a) or clause (b) does not apply, the employer shall, in the absence of any agreement to the contrary, be the first owner of the copyright therein;",
    url: "https://indiankanoon.org/doc/1404402/",
    checkedOn: "2026-11-16",
    verified: false,
    note: "A freelancer works under a contract FOR service, not OF service, so (c) doesn't apply; but (b) makes the paying client first owner of commissioned photographs, paintings, portraits, engravings and films. The wording of (c) differs slightly between copies; check against India Code.",
  },
  "CRA-18-1-provisos": {
    id: "CRA-18-1-provisos",
    act: "Copyright Act, 1957 (as amended in 2012)",
    section: "s.18(1), third and fourth provisos",
    quote:
      "Provided also that the author of the literary or musical work included in a cinematograph film shall not assign or waive the right to receive royalties to be shared on an equal basis with the assignee of copyright for the utilization of such work in any form other than for the communication to the public of the work along with the cinematograph film in a cinema hall, except to the legal heirs of the authors or to a copyright society for collection and distribution and any agreement to contrary shall be void: Provided also that the author of the literary or musical work included in the sound recording but not forming part of any cinematograph film shall not assign or waive the right to receive royalties to be shared on an equal basis with the assignee of copyright for any utilization of such work except to the legal heirs of the authors or to a collecting society for collection and distribution and any assignment to the contrary shall be void:",
    url: "https://indiankanoon.org/doc/1703533/",
    checkedOn: "2026-11-16",
    verified: false,
    note: "Covers authors of literary and musical works only (lyricists, composers), not performers. Film: every use except screening with the film in a cinema hall. Non-film sound recording: every use.",
  },
  "CRA-19-1": {
    id: "CRA-19-1",
    act: "Copyright Act, 1957",
    section: "s.19(1)",
    quote: "No assignment of the copyright in any work shall be valid unless it is in writing signed by the assignor or by his duly authorised agent.",
    url: COPYRIGHT_OFFICE,
    checkedOn: "2026-11-19",
    verified: false,
  },
  "CRA-19-4": {
    id: "CRA-19-4",
    act: "Copyright Act, 1957",
    section: "s.19(4)",
    quote:
      "Where the assignee does not exercise the rights assigned to him under any of the other sub-sections of this section within a period of one year from the date of assignment, the assignment in respect of such rights shall be deemed to have lapsed after the expiry of the said period unless otherwise specified in the assignment.",
    url: COPYRIGHT_OFFICE,
    checkedOn: "2026-11-19",
    note: "Quote corrected on 19 Nov 2026 to the Copyright Office text (\"the rights assigned\", \"within a period of one year\"). Sub-sections (2) to (6) don't apply to assignments made before the 1994 amendment (s.19(7)).",
    verified: false,
  },
  "CRA-19-5": {
    id: "CRA-19-5",
    act: "Copyright Act, 1957",
    section: "s.19(5)",
    quote: "If the period of assignment is not stated, it shall be deemed to be five years from the date of assignment.",
    url: COPYRIGHT_OFFICE,
    checkedOn: "2026-11-16",
    verified: false,
  },
  "CRA-19-6": {
    id: "CRA-19-6",
    act: "Copyright Act, 1957",
    section: "s.19(6)",
    quote: "If the territorial extent of assignment of the rights is not specified, it shall be presumed to extend within India.",
    url: COPYRIGHT_OFFICE,
    checkedOn: "2026-11-16",
    verified: false,
  },
  "CRA-19-9-10": {
    id: "CRA-19-9-10",
    act: "Copyright Act, 1957 (as amended in 2012)",
    section: "s.19(9), s.19(10)",
    quote:
      "(9) No assignment of copyright in any work to make a cinematograph film shall affect the right of the author of the work to claim an equal share of royalties and consideration payable in case of utilization of the work in any form other than for the communication to the public of the work, along with the cinematograph film in a cinema hall. (10) No assignment of the copyright in any work to make a sound recording which does not form part of any cinematograph film shall affect the right of the author of the work to claim an equal share of royalties and consideration payable for any utilization of such work in any form.",
    url: "https://indiankanoon.org/doc/262036/",
    checkedOn: "2026-11-16",
    verified: false,
  },
  "ITA25-37-2-g": {
    id: "ITA25-37-2-g",
    act: ITA_2025,
    section: "s.37(1), s.37(2)(g)",
    quote:
      "(1) The sums payable, as specified in sub-section (2), which are otherwise allowable as a deduction under this Act, shall be allowed as a deduction while computing the income chargeable under section 26 only in the tax year in which such sums are actually paid irrespective of––(a) any provision to the contrary in this Act; or (b) method of accounting regularly followed; or (c) the tax year in which the liability was incurred. (2) ... (g) amount payable by the assessee to a micro or small enterprise beyond the time limit specified in section 15 of the Micro, Small and Medium Enterprises Development Act, 2006.",
    url: ITA_2025_GAZETTE,
    checkedOn: "2026-11-19",
    verified: false,
    note: "Gazette of India Extraordinary, 21 Aug 2025 (assent 21 Aug 2025), p.64. In force from 1 Apr 2026 (s.1(3)); tax years from 1 Apr 2026. Not checked: whether the Finance Act 2026 changed s.37 (the amended CBDT copy was not reachable). The deduction moves to the year of payment; it is not lost.",
  },
  "ITA25-37-3": {
    id: "ITA25-37-3",
    act: ITA_2025,
    section: "s.37(3)",
    quote:
      "In case the amounts specified in sub-section (2), except the sum referred to in clause (g) thereof, are paid after the end of the tax year ... but on or before the due date of filing of return of income under section 263(1) ..., the deduction towards such sum shall be allowed in such tax year.",
    url: ITA_2025_GAZETTE,
    checkedOn: "2026-11-19",
    verified: false,
    note: "So the grace until the return due date does NOT cover payments to micro or small enterprises (clause (g)). Gazette 21 Aug 2025; in force 1 Apr 2026.",
  },
  "ITA61-43B-h": {
    id: "ITA61-43B-h",
    act: "Income-tax Act, 1961",
    section: "s.43B(h)",
    quote:
      "(h) any sum payable by the assessee to a micro or small enterprise beyond the time limit specified in section 15 of the Micro, Small and Medium Enterprises Development Act, 2006 (27 of 2006), shall be allowed ... only in computing the income referred to in section 28 of that previous year in which such sum is actually paid by him :",
    url: "https://wm.incometaxindia.gov.in/w/section-43b-42",
    checkedOn: "2026-11-19",
    verified: false,
    note: "Inserted by the Finance Act 2023 (Act No. 08 of 2023), w.e.f. 1-4-2024. The 1961 Act is repealed by s.536(1) of the Income-tax Act 2025, but it still governs tax years up to FY 2025-26 (s.536(3)). The first proviso's grace until the return due date excludes clause (h).",
  },
  // Case law, not a section of an Act (house rule: case-law-based rules say so).
  // Text read on Indian Kanoon on 20 Nov 2026 (judgment of 29 June 2021,
  // C.A. Nos. 1570-1578 of 2021, R. Subhash Reddy J.); the official SCR copy
  // was not compared. Drives the Udyam timing warning (domain/invoices.ts).
  "SC-SILPI-2021": {
    id: "SC-SILPI-2021",
    act: "Case law: M/s. Silpi Industries v. Kerala State Road Transport Corporation, Supreme Court of India, 29 June 2021 (C.A. Nos. 1570-1578 of 2021)",
    section: "para 26",
    quote:
      "In our view, to seek the benefit of provisions under MSMED Act, the seller should have registered under the provisions of the Act, as on the date of entering into the contract. In any event, for the supplies pursuant to the contract made before the registration of the unit under provisions of the MSMED Act, no benefit can be sought by such entity, as contemplated under MSMED Act.",
    url: "https://indiankanoon.org/doc/134928159/",
    checkedOn: "2026-11-20",
    verified: false,
    note: "Case law, not the Act's text. The Court looked at a 2015 entrepreneur memorandum (the form before Udyam); whether it applies the same way to Udyam registration, and to supplies made after a late registration under an earlier contract, is pending legal review.",
  },
} as const satisfies Record<string, LawSource>;

export type LawSourceId = keyof typeof LAW_SOURCES;
