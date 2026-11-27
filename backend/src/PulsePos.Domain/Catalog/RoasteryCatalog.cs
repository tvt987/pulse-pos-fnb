using PulsePos.Domain.Models;

namespace PulsePos.Domain.Catalog;

public static class RoasteryCatalog
{
    public static readonly IReadOnlyDictionary<string, BranchProfile> Branches =
        new Dictionary<string, BranchProfile>(StringComparer.OrdinalIgnoreCase)
        {
            ["q1-nguyenhue"] = new(
                "q1-nguyenhue",
                "Q1-NH",
                "Q1 Nguyễn Huệ",
                "D1 Nguyen Hue",
                "68 Nguyen Hue, Ben Nghe Ward, District 1, HCMC",
                "TCB",
                "970407",
                "Techcombank",
                "19077742964012",
                "TRUONG VAN TINH",
                "0318492011-001"),
            ["q2-thaodien"] = new(
                "q2-thaodien",
                "Q2-TD",
                "Q2 Thảo Điền",
                "D2 Thao Dien",
                "24 Xuan Thuy, Thao Dien Ward, Thu Duc City, HCMC",
                "TCB",
                "970407",
                "Techcombank",
                "19077742964012",
                "TRUONG VAN TINH",
                "0318492011-002"),
            ["q7-phumyhung"] = new(
                "q7-phumyhung",
                "Q7-PMH",
                "Q7 Phú Mỹ Hưng",
                "D7 Phu My Hung",
                "105 Ton Dat Tien, Tan Phu Ward, District 7, HCMC",
                "TCB",
                "970407",
                "Techcombank",
                "19077742964012",
                "TRUONG VAN TINH",
                "0318492011-003"),
        };

    public static readonly IReadOnlyDictionary<string, ModifierDefinition> Modifiers =
        new Dictionary<string, ModifierDefinition>(StringComparer.OrdinalIgnoreCase)
        {
            ["size-m"] = new("size-m", "size", "Size M (Regular)", 0),
            ["size-l"] = new("size-l", "size", "Size L (+10K)", 10_000, new("ing-oat-milk", 60)),
            ["ice-less"] = new("ice-less", "ice-sugar", "Less Ice", 0),
            ["sugar-50"] = new("sugar-50", "ice-sugar", "Less Sugar (50%)", 0),
            ["sugar-0"] = new("sugar-0", "ice-sugar", "Zero Sugar (0%)", 0),
            ["addon-oat"] = new("addon-oat", "addons", "Barista Oat Milk", 12_000, new("ing-oat-milk", 160)),
            ["addon-shot"] = new("addon-shot", "addons", "Extra Espresso Shot", 15_000, new("ing-beans", 18)),
            ["addon-salt-cream"] = new("addon-salt-cream", "addons", "Sea Salt Cream Foam", 10_000, new("ing-cream", 45)),
            ["prep-warm"] = new("prep-warm", "prep", "Oven Warmed & Crisp", 0),
            ["prep-extra-egg"] = new("prep-extra-egg", "prep", "Extra Organic Poached Egg", 22_000, new("ing-eggs", 1)),
            ["prep-butter"] = new("prep-butter", "prep", "Side Isigny French Butter", 15_000, new("ing-cream", 30)),
        };

    public static readonly IReadOnlyDictionary<string, VoucherDefinition> Vouchers =
        new Dictionary<string, VoucherDefinition>(StringComparer.OrdinalIgnoreCase)
        {
            ["PULSE10"] = new("PULSE10", VoucherType.Percent, 10, 50_000),
            ["MORNING20K"] = new("MORNING20K", VoucherType.Fixed, 20_000, 100_000),
            ["VIP15"] = new("VIP15", VoucherType.Percent, 15, 150_000),
        };

    public static readonly IReadOnlyDictionary<string, MenuItemDefinition> MenuItems =
        new Dictionary<string, MenuItemDefinition>(StringComparer.OrdinalIgnoreCase)
        {
            ["item-flat-white"] = new(
                "item-flat-white", "CF-01", "coffee", "barista", "Cau Dat Arabica Flat White", 68_000,
                [new("ing-beans", 20), new("ing-oat-milk", 140)]),
            ["item-velvet-latte"] = new(
                "item-velvet-latte", "CF-02", "coffee", "barista", "Artisan Rosetta Latte", 72_000,
                [new("ing-beans", 18), new("ing-oat-milk", 180)]),
            ["item-salted-espresso"] = new(
                "item-salted-espresso", "CF-03", "coffee", "barista", "Himalayan Sea-Salt Espresso", 65_000,
                [new("ing-beans", 18), new("ing-cream", 55)]),
            ["item-dirty-matcha"] = new(
                "item-dirty-matcha", "MC-01", "matcha-coldbrew", "barista", "Triple-Layer Uji Matcha Cold Brew", 85_000,
                [new("ing-matcha", 5), new("ing-oat-milk", 150), new("ing-beans", 16)]),
            ["item-matcha-oat"] = new(
                "item-matcha-oat", "MC-02", "matcha-coldbrew", "barista", "Ceremonial Matcha Oat Latte", 78_000,
                [new("ing-matcha", 6), new("ing-oat-milk", 180)]),
            ["item-citrus-coldbrew"] = new(
                "item-citrus-coldbrew", "MC-03", "matcha-coldbrew", "barista", "Yirgacheffe Citrus Cold Brew", 70_000,
                [new("ing-beans", 24)]),
            ["item-croissant"] = new(
                "item-croissant", "BK-01", "bakery", "kitchen", "Isigny Butter Croissant", 58_000,
                [new("ing-croissant", 1)]),
            ["item-pain-suisse"] = new(
                "item-pain-suisse", "BK-02", "bakery", "kitchen", "Sicilian Pistachio Pain Suisse", 75_000,
                [new("ing-croissant", 1), new("ing-pistachio", 35)]),
            ["item-kouign-amann"] = new(
                "item-kouign-amann", "BK-03", "bakery", "kitchen", "Salted Caramel Kouign-Amann", 66_000,
                [new("ing-croissant", 1), new("ing-cream", 25)]),
            ["item-salmon-tartine"] = new(
                "item-salmon-tartine", "BR-01", "brunch", "kitchen", "Smoked Salmon Avocado Tartine", 165_000,
                [new("ing-sourdough", 2), new("ing-salmon", 75), new("ing-eggs", 1)]),
            ["item-avo-feta"] = new(
                "item-avo-feta", "BR-02", "brunch", "kitchen", "Smashed Avo & Whipped Feta Toast", 135_000,
                [new("ing-sourdough", 2), new("ing-eggs", 1)]),
            ["item-bistro-platter"] = new(
                "item-bistro-platter", "BR-03", "brunch", "kitchen", "All-Day Bistro Brunch Platter", 195_000,
                [new("ing-sourdough", 2), new("ing-salmon", 90), new("ing-eggs", 2), new("ing-croissant", 1)]),
        };

    public static List<InventoryItem> CreateInitialBranchInventory(string branchId)
    {
        double mult = branchId.Equals("q1-nguyenhue", StringComparison.OrdinalIgnoreCase)
            ? 1.0
            : branchId.Equals("q2-thaodien", StringComparison.OrdinalIgnoreCase)
                ? 0.92
                : 0.85;

        int Scale(int baseAmount) => (int)Math.Round(baseAmount * mult, MidpointRounding.AwayFromZero);

        return
        [
            new("ing-beans", "INV-CF01", "Cau Dat Arabica Beans (Med)", "coffee-bar", "g",
                Scale(4500), Scale(2840), 1200, 500, 2000, 520),
            new("ing-oat-milk", "INV-ML02", "Barista Oat Milk", "dairy-alt", "ml",
                Scale(12000), Scale(1650), 2200, 900, 6000, 95),
            new("ing-matcha", "INV-MC03", "Ceremonial Uji Matcha", "coffee-bar", "g",
                Scale(450), Scale(215), 100, 40, 250, 4800),
            new("ing-cream", "INV-CR04", "Anchor Whipping Cream", "dairy-alt", "ml",
                Scale(3500), Scale(1920), 800, 350, 2000, 160),
            new("ing-croissant", "INV-BK05", "Laminated Croissant Batch", "bakery", "pcs",
                Scale(48), Math.Max(6, Scale(9)), 12, 5, 24, 21_000),
            new("ing-pistachio", "INV-BK06", "Sicilian Pistachio Paste", "bakery", "g",
                Scale(1200), Scale(680), 300, 120, 800, 1250),
            new("ing-sourdough", "INV-KT07", "Artisan Sourdough Slices", "kitchen", "pcs",
                Scale(60), Scale(34), 14, 6, 30, 14_000),
            new("ing-salmon", "INV-KT08", "Norwegian Smoked Salmon", "kitchen", "g",
                Scale(2400), Scale(1120), 600, 250, 1500, 980),
            new("ing-eggs", "INV-KT09", "Organic Free-Range Eggs", "kitchen", "pcs",
                Scale(72), Scale(41), 16, 8, 36, 6500),
        ];
    }
}
