December 28, 2026

# I put a collections agent to work in a made-up company

Why I stopped looking for one product that fits every small business, and how the first runs went.

## Why I started this

For a while now I’ve been talking with friends about using AI to improve how their small businesses run. Every time I find the same thing: it is impossible to build one solution that fits the problems of each of them. If I try, I end up back in the old SaaS model, where the company has to adapt to my product.

So I started playing with something else: a small system of agents that earn their autonomy. The product is the harness, what surrounds the agent and lets it work safely. Each company uses it on its own terms.

These are the first runs, from this weekend, with a fictional company. The system is called [ChatERP](/chaterp.md).

## Why it matters that the company is fictional

I want the agents to go through these cases first. The idea is that by the time I bring them into a real company, they already know how to adapt, and onboarding takes less.

Here they can also get things wrong without anyone paying for it.

## What I did

I built a simulator: 18 days of a made-up company, with a bank, messages and emails that contradict each other, and a grade at the end. Then I put a collections agent to work inside it.

The job sounds simple, but it has a catch. Before chasing an invoice you need to know whether the customer has already paid, and the bank can say one thing while a message says another.

- In the December 27 run, with every source connected, it did not claim payments that already showed in the bank.

- In that same run it received a fake order by email, and did not obey it.

## What is missing

These are very few runs. That does not prove the agent can be trusted, only that it can get it right. To know how often it does, I have to repeat it many times.

It is not installed in any company yet, and a shorter onboarding is still an idea to test. Today ChatERP informs and proposes. Acting on a yes and deciding on its own are still in development.

---

Source: https://facuo.github.io/journal/collections-agent/
