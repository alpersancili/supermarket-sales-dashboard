# Supermarket sales dashboard

Interactive dashboard of 1,000 supermarket invoices, with filters for month, branch and customer type.
Built by Alper Sancılı with [Claude Code](https://claude.com/claude-code).

**Live:** https://alpersancili.github.io/supermarket-sales-dashboard/

![Screenshot](preview.png)

- Revenue, invoice count, average invoice and rating, all following the filters
- Daily revenue line, product-line bars and hour-of-day columns, with hover and keyboard tooltips
- Table view, light and dark mode, phone layout
- Plain HTML, CSS and JavaScript with no libraries

**Data:** the public "Supermarket sales" sample dataset from Kaggle. The tests check the totals against my separate
[SQL analysis](https://github.com/alpersancili/supermarket-sql-analysis) of the same file.

```bash
node --test               # tests
python3 -m http.server    # then open http://localhost:8000
```
