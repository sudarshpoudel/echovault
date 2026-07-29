import json

with open('audit2.json') as f:
    d = json.load(f)

DEV_TOOLS = {
    'jest','eslint','babel','ts-jest','glob','rimraf','minimatch',
    'flat-cache','file-entry-cache','brace-expansion','test-exclude',
    'create-jest','humanwhocodes','@jest','@eslint','@humanwhocodes',
    'typescript-eslint'
}

prod_vulns = []
dev_vulns = []

for k, v in d.get('vulnerabilities', {}).items():
    is_dev = any(tool in k for tool in DEV_TOOLS)
    entry = f"{k}: {v['severity']}"
    if is_dev:
        dev_vulns.append(entry)
    else:
        prod_vulns.append(entry)

print("=== PRODUCTION RUNTIME VULNERABILITIES ===")
for v in prod_vulns:
    print(" ", v)

print()
print("=== DEV TOOLING ONLY (acceptable) ===")
for v in dev_vulns:
    print(" ", v)

print()
print(f"Production: {len(prod_vulns)} | Dev-only: {len(dev_vulns)}")
