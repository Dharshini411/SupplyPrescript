
import pulp
import json
import sys

def optimize_supply(budget=20000, max_delay_days=14):
    options = {
        "Air Freight": {"cost": 15000, "delay": 2},
        "Secondary Supplier": {"cost": 10000, "delay": 5},
        "Delay Launch": {"cost": 30000, "delay": 14},
    }

    delay_penalty = 1000

    model = pulp.LpProblem(
        "SupplyPrescript",
        pulp.LpMinimize
    )

    choose = {
        name: pulp.LpVariable(
            f"choose_{i}",
            cat=pulp.LpBinary
        )
        for i, name in enumerate(options)
    }

    model += pulp.lpSum(
        (data["cost"] + delay_penalty * data["delay"])
        * choose[name]
        for name, data in options.items()
    )

    model += pulp.lpSum(choose.values()) == 1

    model += pulp.lpSum(
        data["cost"] * choose[name]
        for name, data in options.items()
    ) <= budget

    model += pulp.lpSum(
        data["delay"] * choose[name]
        for name, data in options.items()
    ) <= max_delay_days

    model.solve(pulp.PULP_CBC_CMD(msg=False))

    status = pulp.LpStatus[model.status]

    result = {
        "status": status,
        "budget": budget,
        "max_delay_days": max_delay_days,
        "recommended_action": None,
        "estimated_cost": None,
        "expected_delay_days": None,
        "objective_score": None
    }

    if status == "Optimal":
        for name, variable in choose.items():
            if pulp.value(variable) is not None and pulp.value(variable) > 0.5:
                data = options[name]
                result.update({
                    "recommended_action": name,
                    "estimated_cost": data["cost"],
                    "expected_delay_days": data["delay"],
                    "objective_score": (
                        data["cost"] + delay_penalty * data["delay"]
                    )
                })
                break

    return result


if __name__ == "__main__":
    # Optional command-line arguments: budget, max delay
    budget = int(sys.argv[1]) if len(sys.argv) > 1 else 20000
    max_delay = int(sys.argv[2]) if len(sys.argv) > 2 else 14

    print(json.dumps(
        optimize_supply(budget, max_delay),
        indent=4
    ))
