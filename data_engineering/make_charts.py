"""
SupplyPrescript - make_charts.py
Draws the EDA charts as PNG files in docs/figures/.
Reads data/clean/shipments_clean.csv (made by prepare_data.py). It does not change any data.

Charts:
  1. late_rate_by_shipping_mode.png
  2. late_rate_by_market_and_segment.png
  3. late_rate_by_month.png
"""

import calendar
from pathlib import Path

import matplotlib

matplotlib.use("Agg")  # draw straight into files, no window needed
import matplotlib.pyplot as plt

from eda import add_time_columns, late_rates, load_clean, shipped_orders

FIGURES_DIR = Path("docs/figures")
BAR_COLOR = "#3b6ea5"
LINE_COLOR = "#777777"


def finish_axes(ax, overall, title):
    """Same look for every chart: 0-100% axis, title and a line for the overall late rate."""
    ax.set_ylim(0, 108)  # starts at 0 so small differences are not made to look big
    ax.set_title(title)
    ax.axhline(overall * 100, color=LINE_COLOR, linestyle="--", linewidth=1,
               label=f"all orders: {overall:.1%}")
    ax.legend(loc="upper right", frameon=False)  # the top right is empty in every chart
    ax.spines[["top", "right"]].set_visible(False)


def draw_bars(ax, table, labels=None, label_size=10):
    """One bar per row of a late_rates table, with the percentage written on top."""
    labels = labels or [str(name) for name in table.index]
    bars = ax.bar(labels, table["late_rate"] * 100, color=BAR_COLOR)
    ax.bar_label(bars, labels=[f"{v:.1f}%" for v in table["late_rate"] * 100],
                 padding=2, fontsize=label_size)


def chart_shipping_mode(shipped, overall, outdir):
    table = late_rates(shipped, "shipping_mode")
    labels = [f"{mode}\n{int(row['orders']):,} orders" for mode, row in table.iterrows()]
    fig, ax = plt.subplots(figsize=(8, 5))
    draw_bars(ax, table, labels)
    ax.set_ylabel("Late deliveries (%)")
    finish_axes(ax, overall, "Late rate by shipping mode")
    return save(fig, outdir / "late_rate_by_shipping_mode.png")


def chart_market_and_segment(shipped, overall, outdir):
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11, 5), sharey=True,
                                   gridspec_kw={"width_ratios": [5, 3]})
    draw_bars(ax1, late_rates(shipped, "market"))
    draw_bars(ax2, late_rates(shipped, "customer_segment"))
    ax1.set_ylabel("Late deliveries (%)")
    finish_axes(ax1, overall, "By market")
    finish_axes(ax2, overall, "By customer segment")
    fig.suptitle("Late rate by market and customer segment")
    return save(fig, outdir / "late_rate_by_market_and_segment.png")


def chart_month(shipped, overall, outdir):
    table = late_rates(shipped, "month").sort_index()
    labels = [calendar.month_abbr[m] for m in table.index]
    fig, ax = plt.subplots(figsize=(10, 5))
    draw_bars(ax, table, labels, label_size=8)
    ax.set_ylabel("Late deliveries (%)")
    finish_axes(ax, overall, "Late rate by month of the order")
    return save(fig, outdir / "late_rate_by_month.png")


def save(fig, path):
    fig.tight_layout()
    fig.savefig(path, dpi=110)
    plt.close(fig)
    return path


def main():
    shipped = add_time_columns(shipped_orders(load_clean()))
    overall = shipped["late_delivery"].mean()
    FIGURES_DIR.mkdir(parents=True, exist_ok=True)
    for make in (chart_shipping_mode, chart_market_and_segment, chart_month):
        print(f"Saved {make(shipped, overall, FIGURES_DIR).as_posix()}")


if __name__ == "__main__":
    main()