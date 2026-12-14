"""MetricMind capstone: ML intent classifier vs rule-based NLU (port of lib/nlu.ts)."""
import random, joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.metrics import accuracy_score, classification_report

random.seed(42)
# metric -> (train phrasings, held-out phrasings the rules have never seen)
M = {
 "revenue": (["revenue", "sales", "income", "total sales"], ["how much did we earn", "top line", "takings", "money coming in"]),
 "cost": (["cost", "costs", "expenses", "expense"], ["how much did we spend", "outgoings", "money going out", "spending"]),
 "margin": (["margin", "profit"], ["what is left after costs", "net gain", "earnings after expenses", "bottom line"]),
 "margin_pct": (["margin %", "margin percentage", "profitability"], ["how profitable are we", "profit rate", "what share is profit", "efficiency of sales"]),
 "none": (["customer churn", "employee count", "website traffic", "stock price"], ["how many users left", "headcount trend", "page views", "share value"]),
}
WRAP = ["show {m}", "what is the {m}", "{m} by region", "{m} in Technology", "{m} for West", "tell me the {m}", "{m} by category", "give me {m} in East"]

def make(idx):
    return [(w.format(m=p), k) for k, v in M.items() for p in v[idx] for w in WRAP]

train, test_seen, test_unseen = make(0), make(0), make(1)
random.shuffle(train)

# rule-based baseline = same synonym table as lib/nlu.ts (longest match first)
SYN = {"revenue":"revenue","sales":"revenue","income":"revenue","cost":"cost","costs":"cost","expense":"cost","expenses":"cost",
       "margin":"margin","profit":"margin","margin %":"margin_pct","margin percent":"margin_pct","margin percentage":"margin_pct","profitability":"margin_pct"}
def rule(q):
    q = q.lower()
    for k in sorted(SYN, key=len, reverse=True):
        if k in q: return SYN[k]
    return "none"

X, y = zip(*train)
clf = make_pipeline(TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5)), LogisticRegression(max_iter=1000))
clf.fit(X, y)

for name, data in [("Seen phrasings", test_seen), ("Unseen phrasings", test_unseen)]:
    Xt, yt = zip(*data)
    print(f"{name}: rule-based={accuracy_score(yt, [rule(q) for q in Xt]):.2f}  ML={accuracy_score(yt, clf.predict(Xt)):.2f}")
Xt, yt = zip(*test_unseen)
print("\nML report (unseen):\n", classification_report(yt, clf.predict(Xt), zero_division=0))
joblib.dump(clf, "intent_model.joblib")
