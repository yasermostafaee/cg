# Iran Maghrib starter data

The starter covers all 31 provincial capitals for the 30 days of Ramadan 1448 in Iran, from
8 February to 9 March 2027 inclusive, using Iranian local time (UTC+03:30). The date range comes
from the Iranian calendar published by the University of Tehran Institute of Geophysics.
[Calendar for 1405, PDF mirror](https://www.avazehgostar.com/file/pdf/calendar_1405)

The generator pins the Persian names and coordinates from a Wikidata CC0 snapshot taken
on 9 December 2026. Each city has a stable ID from its Wikidata item. The source query
selects the present-day provinces, their capitals and each capital's coordinates. The former
Khorasan Province is excluded. The starter uses the display spellings بوشهر and خرم‌آباد.
[Wikidata Query Service](https://www.wikidata.org/wiki/Wikidata:SPARQL_query_service/en),
[Wikidata license](https://www.wikidata.org/wiki/Wikidata:Licensing)

```sparql
SELECT ?province ?provinceName ?capital ?name ?coord WHERE {
  ?province wdt:P31 wd:Q1344695; wdt:P17 wd:Q794; wdt:P36 ?capital; rdfs:label ?provinceName.
  ?capital wdt:P625 ?coord; rdfs:label ?name.
  FILTER(LANG(?provinceName) = "fa" && LANG(?name) = "fa")
  FILTER(?province != wd:Q6178890)
}
```

The calculation finds each city's evening crossing of the solar centre at 4.5° below the
horizon and rounds to the nearest minute. It implements the published USNO solar position and
sidereal-time formulas. These are calculated times for the selected city coordinates.
[Tehran method parameters](https://praytimes.org/docs/manual),
[USNO solar position](https://aa.usno.navy.mil/faq/sun_approx),
[USNO sidereal time](https://aa.usno.navy.mil/faq/GAST)

Reference checks use 17:58 for Tehran, 17:24 for Mashhad and 18:00 for Isfahan on 8 February.
End-of-season checks use 18:24 for Tehran on 9 March, 17:51 for Mashhad and 18:23 for Isfahan
on 8 March. The generator allows a one-minute difference for the selected coordinates and rounding.
[Tehran](https://www.prayertimes.me/en/Ramadan/1448/Iran),
[Mashhad](https://rattilha.com/en/ramadan/ir/mashhad),
[Isfahan](https://rattilha.com/en/ramadan/ir/isfahan)

Run `python packages/starter-templates/scripts/generate-iran-maghrib.py` from the repository root.
The generator uses the Python standard library and runs offline. It produces 30 local
times for each of the 31 capitals in `src/iran-maghrib-data.ts`.
