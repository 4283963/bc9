#!/usr/bin/env python3
import json
import time
import math
import random
import requests
import argparse
from typing import List, Dict

GATEWAY_URL = "http://localhost:8080/api/scan"
CAR_ID = "radar-car-001"
SCAN_INTERVAL = 0.5
POINTS_PER_SCAN = 36


def generate_tunnel_wall_points(
    car_x: float,
    car_z: float,
    car_angle: float,
    tunnel_width: float = 4.0,
    tunnel_height: float = 2.5,
    points_count: int = 36
) -> List[Dict[str, float]]:
    points = []

    for i in range(points_count):
        angle = car_angle + (i / points_count) * math.pi * 2
        distance = random.uniform(2.5, 8.0)

        if abs(math.sin(angle)) < 0.3:
            distance = tunnel_width / 2 + random.uniform(0, 0.5)
        elif abs(math.sin(angle)) > 0.95:
            distance = tunnel_width / 2 + random.uniform(0, 0.3)

        noise = random.uniform(-0.1, 0.1)
        actual_distance = distance + noise

        x = car_x + math.cos(angle) * actual_distance
        z = car_z + math.sin(angle) * actual_distance

        height_ratio = abs(math.cos(angle))
        y = random.uniform(0.1, tunnel_height * height_ratio + 0.3)

        points.append({"x": x, "y": y, "z": z})

    return points


def simulate_car_movement(
    duration: int = 60,
    speed: float = 1.5,
    tunnel_curve: float = 0.1,
    get_stuck_at: int = 0
):
    car_x = 0.0
    car_z = 0.0
    car_y = 0.0
    car_angle = 0.0
    is_stuck = False
    stuck_x = 0.0
    stuck_z = 0.0
    stuck_angle = 0.0

    print(f"🚗 小车模拟器启动")
    print(f"📡 发送地址: {GATEWAY_URL}")
    print(f"⏱️  扫描间隔: {SCAN_INTERVAL}秒")
    print(f"📍 每帧点数: {POINTS_PER_SCAN}")
    print(f"🎯 预计运行: {duration}秒")
    if get_stuck_at > 0:
        print(f"⚠️  模拟卡死: 第 {get_stuck_at} 秒后")
    print("-" * 60)

    start_time = time.time()
    frame_count = 0

    try:
        while time.time() - start_time < duration:
            frame_start = time.time()
            elapsed = time.time() - start_time

            if get_stuck_at > 0 and elapsed >= get_stuck_at and not is_stuck:
                is_stuck = True
                stuck_x = car_x
                stuck_z = car_z
                stuck_angle = car_angle
                print(f"\n⚠️  === 小车模拟被卡住！位置不变，电流飙升 ===\n")

            if not is_stuck:
                car_angle += tunnel_curve * SCAN_INTERVAL * speed
                car_x += math.cos(car_angle) * speed * SCAN_INTERVAL
                car_z += math.sin(car_angle) * speed * SCAN_INTERVAL
                motor_current = 1.0 + random.uniform(-0.3, 0.5)
            else:
                car_x = stuck_x + random.uniform(-0.01, 0.01)
                car_z = stuck_z + random.uniform(-0.01, 0.01)
                car_angle = stuck_angle + random.uniform(-0.005, 0.005)
                motor_current = 3.5 + random.uniform(0, 1.5)

            points = generate_tunnel_wall_points(
                car_x, car_z, car_angle,
                tunnel_width=4.0 + math.sin(time.time() * 0.3) * 1.0,
                tunnel_height=2.5 + math.sin(time.time() * 0.2) * 0.5,
                points_count=POINTS_PER_SCAN
            )

            payload = {
                "carId": CAR_ID,
                "timestamp": int(time.time() * 1000),
                "carPos": {
                    "x": car_x,
                    "y": car_y,
                    "z": car_z
                },
                "carSpeed": 0.0 if is_stuck else speed,
                "motorCurrent": motor_current,
                "points": points
            }

            try:
                response = requests.post(
                    GATEWAY_URL,
                    json=payload,
                    timeout=2
                )
                response.raise_for_status()
                result = response.json()

                frame_count += 1
                if frame_count % 10 == 0 or is_stuck:
                    status_emoji = "⚠️" if is_stuck else "✅"
                    print(
                        f"{status_emoji} 帧:{frame_count:4d} | "
                        f"位置:({car_x:6.2f},{car_z:6.2f}) | "
                        f"速度:{(0.0 if is_stuck else speed):4.1f}m/s | "
                        f"电流:{motor_current:5.2f}A | "
                        f"点数:{len(points):3d} | "
                        f"seq:{result.get('seqNum', 0)}"
                    )

            except requests.exceptions.RequestException as e:
                print(f"❌ 发送失败: {e}")
                time.sleep(1)
                continue

            elapsed = time.time() - frame_start
            sleep_time = max(0, SCAN_INTERVAL - elapsed)
            time.sleep(sleep_time)

    except KeyboardInterrupt:
        print("\n🛑 模拟停止")
    finally:
        print(f"\n📊 统计: 共发送 {frame_count} 帧数据")
        print(f"⏱️  总耗时: {time.time() - start_time:.1f}秒")


def main():
    parser = argparse.ArgumentParser(description="激光雷达小车模拟器")
    parser.add_argument(
        "--duration",
        type=int,
        default=120,
        help="模拟运行时长（秒），默认120秒"
    )
    parser.add_argument(
        "--speed",
        type=float,
        default=1.5,
        help="小车速度（m/s），默认1.5m/s"
    )
    parser.add_argument(
        "--curve",
        type=float,
        default=0.08,
        help="隧道弯曲度，默认0.08"
    )
    parser.add_argument(
        "--gateway",
        type=str,
        default=GATEWAY_URL,
        help="网关地址，默认http://localhost:8080/api/scan"
    )
    parser.add_argument(
        "--car-id",
        type=str,
        default=CAR_ID,
        help="小车ID"
    )
    parser.add_argument(
        "--get-stuck-at",
        type=int,
        default=0,
        help="模拟卡死的时间（秒），0=不模拟，默认0"
    )

    args = parser.parse_args()
    global GATEWAY_URL, CAR_ID
    GATEWAY_URL = args.gateway
    CAR_ID = args.car_id

    simulate_car_movement(
        duration=args.duration,
        speed=args.speed,
        tunnel_curve=args.curve,
        get_stuck_at=args.get_stuck_at
    )


if __name__ == "__main__":
    main()
