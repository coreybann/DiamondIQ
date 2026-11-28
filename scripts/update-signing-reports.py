import importlib.util
import json
import re
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

DATA_FILE = Path("public/data/free-agent-signing-reports-2027.json")
PLAYER_FILE = Path("public/data/free-agents-2027.json")
ID_FILE = Path("public/data/free-agent-mlb-ids-2027.json")

spec = importlib.util.spec_from_file_location(
    "news_reader", Path("scripts/check-option-news.py")
)
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)

players = json.loads(PLAYER_FILE.read_text())["players"]
player_ids = json.loads(ID_FILE.read_text())["matched"]

with urllib.request.urlopen(
    "https://statsapi.mlb.com/api/v1/teams?sportId=1",
    timeout=20,
) as response:
    teams = json.load(response)["teams"]

queries = {
    "MLB Contract Agreements":
        'MLB ("agrees to terms" OR "agreed to terms" OR '
        '"agrees to deal" OR "agreed to deal") after:2026-10-25',
    "MLB Free Agent Signings":
        'MLB ("free agent signing" OR "signs with" OR '
        '"signed with") after:2026-10-25',
    "MLB Re-Signings":
        'MLB ("re-signs" OR "re-signed" OR '
        '"returns on one-year deal") after:2026-10-25',
    "MLB Pitcher Signings":
        'MLB pitcher ("signs" OR "agrees to" OR '
        '"re-signs") after:2026-10-25',
    "MLB Position Player Signings":
        'MLB hitter ("signs" OR "agrees to" OR '
        '"re-signs") after:2026-10-25',
}

feeds = {
    **reader.FEEDS,
    **{
        name: "https://news.google.com/rss/search?q="
        + urllib.parse.quote(query)
        + "&hl=en-US&gl=US&ceid=US:en"
        for name, query in queries.items()
    },
}

agreement_pattern = re.compile(
    r"\b(agrees? to|agreed to|signs?|signed|re-signs?|"
    r"re-signed|finalizes?|finalized)\b",
    re.I,
)

uncertain_pattern = re.compile(
    r"\b(rumou?rs?|could|might|may sign|interested in|"
    r"expected to|close to|negotiating|extension talks|"
    r"if|even if|signs elsewhere|signed elsewhere|"
    r"would sign|should sign|could sign|"
    r"potential signing|possible signing|"
    r"linked to|prediction|predicts?|projecting|projected contract|replacement|replacements|division rival|divisional rival|fiercest rival|potential reunion)\b",
    re.I,
)

def detect_team(headline, player_name):
    headline = re.split(r"\s[-–—]\s", headline)[0]
    player = rf"(?<!\w){re.escape(player_name)}(?!\w)"

    verb = (
        r"(?:re[- ]?signs?|re[- ]?signed|"
        r"signs?|signed|to sign|to re-sign)"
    )

    matches = set()

    for team in teams:
        names = {team["name"], team.get("teamName", "")}

        for name in names:
            if not name:
                continue

            destination = rf"(?<!\w){re.escape(name)}(?!\w)"

            patterns = [
                # Blue Jays To Sign Adrian Morejon
                rf"{destination}\s+(?:reportedly\s+)?{verb}\s+{player}",

                # Adrian Morejon signs with Blue Jays
                rf"{player}\s+(?:reportedly\s+)?{verb}\s+(?:with\s+)?(?:the\s+)?{destination}",

                # Adrian Morejon agrees to deal with Blue Jays
                rf"{player}\s+(?:reportedly\s+)?(?:agrees?|agreed)\s+to\s+[^,:;]{{1,65}}?\s+with\s+(?:the\s+)?{destination}",

                # Padres' JoJo Romero: Agrees to terms with San Diego
                rf"{destination}['’]s?\s+{player}:\s*(?:reportedly\s+)?(?:agrees?|agreed)\s+to\s+(?:terms|a deal)",

                # Player, team agree to contract
                rf"{player},\s*{destination}\s+(?:reportedly\s+)?(?:agree|agreed)\s+to\b",

                # Player re-signs with team
                rf"{player}\s+(?:reportedly\s+)?re[- ]?signs?\s+with\s+(?:the\s+)?{destination}",
            ]

            if any(re.search(pattern, headline, re.I) for pattern in patterns):
                matches.add(team["name"])

    return next(iter(matches)) if len(matches) == 1 else None


def publisher(headline):
    parts = re.split(r"\s[-–—]\s", headline)
    if len(parts) < 2:
        return None

    name = parts[-1].strip().lower()
    return name if name else None

reports = defaultdict(list)

for source, url in feeds.items():
    try:
        articles = reader.fetch_articles(url)
    except Exception as error:
        print(f"Feed error ({source}): {error}")
        continue

    for article in articles:
        headline = article["title"]
        if not agreement_pattern.search(headline):
            continue
        if uncertain_pattern.search(headline):
            continue

        # Contract extensions are not automatically free-agent signings.
        extension_pattern = re.compile(
            r"\b(contract extension|extends contract|"
            r"signs extension|agrees to extension|"
            r"agreed to extension|extended through)\b",
            re.I,
        )
        if extension_pattern.search(headline):
            continue

        for player in players:
            name = player["name"]
            if not re.search(
                rf"(?<!\w){re.escape(name)}(?!\w)",
                headline,
                re.I,
            ):
                continue

            team = detect_team(headline, name)
            if not team:
                continue

            try:
                date = parsedate_to_datetime(
                    article["published"]
                ).date().isoformat()
            except (ValueError, TypeError):
                continue

            if date < "2026-10-29":
                continue

            # Require an explicit agreement involving this player.
            escaped_name = re.escape(name)
            signing_verb = (
                r"(?:agrees? to|agreed to|signs?|signed|"
                r"re-signs?|re-signed|finalizes?|finalized)"
            )
            player_agreement = (
                re.search(
                    rf"(?<!\w){escaped_name}(?!\w).{{0,90}}\b{signing_verb}\b",
                    headline,
                    re.I,
                )
                or re.search(
                    rf"\b{signing_verb}\b.{{0,90}}(?<!\w){escaped_name}(?!\w)",
                    headline,
                    re.I,
                )
            )
            if not player_agreement:
                continue

            reports[name].append({
                "team": team,
                "date": date,
                "headline": headline,
                "publisher": article.get("publisher") or publisher(headline),
                "url": article["url"],
            })

# Supplement broad feeds with targeted player searches.
from email.utils import parsedate_to_datetime

for name, matches in list(reports.items()):
    publishers = {
        match["publisher"]
        for match in matches
        if match.get("publisher")
    }
    destinations = {match["team"] for match in matches}

    if len(publishers) >= 2 and len(destinations) == 1:
        continue

    query = (
        f'"{name}" (signs OR signed OR agrees OR "to sign") '
        "after:2026-10-29"
    )
    url = (
        "https://news.google.com/rss/search?q="
        + urllib.parse.quote(query)
        + "&hl=en-US&gl=US&ceid=US:en"
    )

    try:
        articles = reader.fetch_articles(url)
    except Exception as error:
        print(f"Targeted search error ({name}): {error}")
        continue

    for article in articles:
        headline = article["title"]

        if uncertain_pattern.search(headline):
            continue

        if re.search(
            r"contract extension|signs extension|agrees to extension",
            headline,
            re.I,
        ):
            continue

        team = detect_team(headline, name)
        if not team:
            continue

        try:
            date = parsedate_to_datetime(
                article["published"]
            ).date().isoformat()
        except (ValueError, TypeError):
            continue

        if date < "2026-10-29":
            continue

        reports[name].append({
            "team": team,
            "date": date,
            "headline": headline,
            "publisher": article.get("publisher") or publisher(headline),
            "url": article["url"],
        })

    print(f"TARGETED SEARCH COMPLETE: {name}")

existing = json.loads(DATA_FILE.read_text())
# Known false reports that must not be carried forward.
# Remove an exclusion only after independently verifying a real signing.
INVALIDATED_REPORT_IDS = {669373}  # Tarik Skubal

saved = {
    report["playerId"]: report
    for report in existing["signings"]
    if report["playerId"] not in INVALIDATED_REPORT_IDS
}

for name, articles in reports.items():
    by_team = defaultdict(list)

    for article in articles:
        by_team[article["team"]].append(article)

    if len(by_team) != 1:
        print(f"SKIPPED conflicting teams: {name}")
        for conflict_team, reports in by_team.items():
            for report in reports:
                print(
                    f"  CONFLICT | {conflict_team} | "
                    f"{report['date']} | {report['publisher']} | "
                    f"{report['headline']}"
                )
        continue

    team, matches = next(iter(by_team.items()))

    unique_articles = {
        article["url"]: article
        for article in matches
    }

    unique_publishers = {
        article["publisher"]
        for article in unique_articles.values()
        if article["publisher"] is not None
    }

    if len(unique_publishers) < 2:
        print(f"SKIPPED insufficient sources: {name}")
        continue

    print(f"VALIDATION: {name} -> {team}")
    for article in unique_articles.values():
        print(
            f"  {article['date']} | "
            f"{article['publisher']} | "
            f"{article['headline']}"
        )

    player_id = player_ids.get(name)
    if not player_id:
        print(f"SKIPPED missing MLB ID: {name}")
        continue

    if player_id in saved:
        continue

    if player_id in INVALIDATED_REPORT_IDS:
        print(f"SKIPPED invalidated report: {name}")
        continue

    latest_report = max(
        unique_articles.values(),
        key=lambda article: article["date"],
    )

    saved[player_id] = {
        "playerId": player_id,
        "playerName": name,
        "team": team,
        "date": latest_report["date"],
        "status": "Signing Reported",
        "sources": list(unique_articles.values()),
    }

    print(f"NEW REPORT: {name} -> {team}")

# Merge official MLB free-agent transactions.
import urllib.request

transaction_url = (
    "https://statsapi.mlb.com/api/v1/transactions"
    "?sportId=1&startDate=2026-10-29"
    "&endDate=" + datetime.now(timezone.utc).strftime("%Y-%m-%d")
)

with urllib.request.urlopen(transaction_url, timeout=30) as response:
    official_transactions = json.load(response).get("transactions", [])

tracked_ids = {
    int(player_id): name
    for name, player_id in player_ids.items()
    if player_id
}

official_count = 0

for transaction in sorted(
    official_transactions,
    key=lambda item: item.get("date", ""),
):
    if transaction.get("typeCode") != "SFA":
        continue

    player_id = transaction.get("person", {}).get("id")
    team = transaction.get("toTeam", {}).get("name")
    date = transaction.get("date")
    description = transaction.get("description", "")

    if player_id not in tracked_ids or not team or not date:
        continue

    previous = saved.get(player_id, {})
    same_team = previous.get("team") == team

    sources = [
        source for source in previous.get("sources", [])
        if same_team and source.get("publisher") != "MLB Stats API"
    ]

    sources.append({
        "url": transaction_url,
        "publisher": "MLB Stats API",
        "headline": description,
        "date": date,
        "team": team,
    })

    saved[player_id] = {
        "playerId": player_id,
        "playerName": tracked_ids[player_id],
        "team": team,
        "date": min(previous.get("date") or date, date) if same_team else date,
        "officialSigningDate": date,
        "officiallyConfirmed": True,
        "contractType": (
            "minor-league"
            if "minor league contract" in description.lower()
            else "unspecified"
        ),
        "status": "Signing Reported",
        "sources": sources,
    }

    official_count += 1
    print(f"MLB CONFIRMED: {tracked_ids[player_id]} -> {team}")

print(f"Official MLB signing transactions matched: {official_count}")

updated_signings = sorted(
    saved.values(),
    key=lambda report: report["date"],
    reverse=True,
)

import sys

if updated_signings == existing["signings"]:
    print("No signing report changes. File left unchanged.")
elif "--write" in sys.argv:
    existing["signings"] = updated_signings
    existing["lastUpdated"] = datetime.now(
        timezone.utc
    ).isoformat()
    DATA_FILE.write_text(
        json.dumps(existing, indent=2, ensure_ascii=False) + "\n"
    )
    print("Signing reports saved.")
else:
    print("DRY RUN: Changes detected. No files were modified.")

print(f"Total detected reports: {len(existing['signings'])}")
