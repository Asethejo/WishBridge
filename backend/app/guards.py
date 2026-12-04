# Phrases that signal someone is asking for money in exchange for a job, referral or introduction.
# Real victims of job scams are often asked for "fees" first, so this is a hard block on help offers.
PAYMENT_DEMAND = (
    "registration fee", "processing fee", "security deposit", "training fee to get",
    "pay to get", "pay for the job", "pay a fee", "send money", "transfer money",
    "deposit to get", "fee to get", "gift card", "upfront payment", "pay me to",
)


def check_no_payment_demand(text: str) -> None:
    lowered = text.lower()
    if any(p in lowered for p in PAYMENT_DEMAND):
        raise ValueError(
            "WishBridge does not allow requests for payment in exchange for jobs, referrals or introductions. "
            "Describe the help you need instead. Report anyone who asks you to pay."
        )
