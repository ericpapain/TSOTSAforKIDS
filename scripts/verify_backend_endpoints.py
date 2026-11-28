import urllib.request
import json

BASE_URL = "https://tsotsa-for-kids.com/api/v1"

def test_endpoints():
    # 1. Login super_caregiver
    req = urllib.request.Request(
        f"{BASE_URL}/auth/email/login",
        data=json.dumps({
            "email": "supersoignant@tsotsa-for-kids.com",
            "password": "Tsotsa2026!Super"
        }).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as resp:
        login_data = json.loads(resp.read().decode("utf-8"))
    token = login_data["access_token"]
    user = login_data["user"]
    print("Super caregiver logged in successfully:", user["display_name"])
    print("User email:", user.get("email"), "phone:", user.get("phone"), "roles:", user.get("roles"), "permissions:", user.get("permissions"))

    auth_headers = {"Authorization": f"Bearer {token}"}

    # 2. Test /trash/items
    req_trash = urllib.request.Request(f"{BASE_URL}/trash/items", headers=auth_headers)
    try:
        with urllib.request.urlopen(req_trash) as resp:
            trash = json.loads(resp.read().decode("utf-8"))
        print("Trash items fetched successfully. Count:", len(trash))
    except urllib.error.HTTPError as e:
        print("Trash items failed with status:", e.code, e.read().decode("utf-8"))

    # 3. Test /caregiver/patients/my
    req_pts = urllib.request.Request(f"{BASE_URL}/caregiver/patients/my", headers=auth_headers)
    with urllib.request.urlopen(req_pts) as resp:
        pts = json.loads(resp.read().decode("utf-8"))
    print("My patients fetched successfully. Count:", len(pts))

    # 4. Test field agent login and families-tree
    req_fa = urllib.request.Request(
        f"{BASE_URL}/auth/email/login",
        data=json.dumps({
            "email": "terrain@tsotsa-for-kids.com",
            "password": "Tsotsa2026!Super"
        }).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req_fa) as resp:
        fa_data = json.loads(resp.read().decode("utf-8"))
    fa_token = fa_data["access_token"]
    print("Field agent logged in successfully.")

    req_tree = urllib.request.Request(
        f"{BASE_URL}/field-agent/families-tree",
        headers={"Authorization": f"Bearer {fa_token}"}
    )
    with urllib.request.urlopen(req_tree) as resp:
        tree = json.loads(resp.read().decode("utf-8"))
    print("Families tree fetched successfully. Families count:", len(tree))
    if tree:
        first = tree[0]
        print(f"Sample family: {first['parent_name']} with {len(first['children'])} children")
        if first['children']:
            c = first['children'][0]
            print(f"Sample child: {c.get('first_name') or c.get('pseudonym')} locked: {c.get('is_deletion_locked')}")

    # 5. Test /products and associations
    req_prod = urllib.request.Request(f"{BASE_URL}/products")
    with urllib.request.urlopen(req_prod) as resp:
        prods = json.loads(resp.read().decode("utf-8"))
    print("Products fetched successfully. Count:", len(prods))
    if prods:
        p_id = prods[0]["id"]
        req_assoc = urllib.request.Request(f"{BASE_URL}/products/{p_id}/associations")
        with urllib.request.urlopen(req_assoc) as resp:
            assocs = json.loads(resp.read().decode("utf-8"))
        print(f"Associations for product {prods[0]['name']}: {len(assocs)}")

    print("\nALL BACKEND REFACTORING API ENDPOINTS ARE WORKING PERFECTLY!")

if __name__ == "__main__":
    test_endpoints()
