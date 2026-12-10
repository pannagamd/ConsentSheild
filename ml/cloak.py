import json
import os
import sys
from pathlib import Path

import torch
import torch.nn.functional as F
from PIL import Image
from torchvision.models import ResNet18_Weights, resnet18

IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]


def load_model():
    weights = ResNet18_Weights.DEFAULT
    model = resnet18(weights=weights)
    model.eval()
    categories = weights.meta.get("categories", [])
    return model, categories


def normalize(tensor: torch.Tensor, mean: torch.Tensor, std: torch.Tensor) -> torch.Tensor:
    return (tensor - mean) / std


def image_to_tensor(img: Image.Image) -> torch.Tensor:
    rgb = img.convert("RGB").resize((224, 224), Image.Resampling.BILINEAR)
    raw = torch.frombuffer(bytearray(rgb.tobytes()), dtype=torch.uint8)
    arr = raw.view(224, 224, 3).permute(2, 0, 1).float() / 255.0
    return arr.unsqueeze(0)


def tensor_to_pil(tensor: torch.Tensor) -> Image.Image:
    clamped = tensor.squeeze(0).detach().clamp(0.0, 1.0)
    uint8_hwc = (clamped * 255.0).round().byte().permute(1, 2, 0).cpu().numpy()
    return Image.fromarray(uint8_hwc, mode="RGB")


def predict(model: torch.nn.Module, categories: list[str], x_unit: torch.Tensor, mean: torch.Tensor, std: torch.Tensor):
    with torch.no_grad():
        logits = model(normalize(x_unit, mean, std))
        probs = F.softmax(logits, dim=1)
        conf, idx = probs.max(dim=1)
    class_idx = int(idx.item())
    label = categories[class_idx] if class_idx < len(categories) else f"class_{class_idx}"
    return class_idx, label, float(conf.item())


def fgsm_step(
    model: torch.nn.Module,
    x_unit: torch.Tensor,
    target_idx: int,
    epsilon: float,
    mean: torch.Tensor,
    std: torch.Tensor,
) -> torch.Tensor:
    x_adv = x_unit.clone().detach().requires_grad_(True)
    logits = model(normalize(x_adv, mean, std))
    target = torch.tensor([target_idx], dtype=torch.long)
    loss = F.cross_entropy(logits, target)
    model.zero_grad()
    loss.backward()
    grad_sign = x_adv.grad.detach().sign()
    return (x_unit + epsilon * grad_sign).clamp(0.0, 1.0).detach()


def pgd_fallback(
    model: torch.nn.Module,
    x_orig: torch.Tensor,
    target_idx: int,
    max_epsilon: float,
    steps: int,
    step_size: float,
    mean: torch.Tensor,
    std: torch.Tensor,
) -> torch.Tensor:
    x_adv = x_orig.clone().detach()
    for _ in range(steps):
        x_adv.requires_grad_(True)
        logits = model(normalize(x_adv, mean, std))
        target = torch.tensor([target_idx], dtype=torch.long)
        loss = F.cross_entropy(logits, target)
        model.zero_grad()
        loss.backward()
        with torch.no_grad():
            x_adv = x_adv + step_size * x_adv.grad.sign()
            delta = torch.clamp(x_adv - x_orig, min=-max_epsilon, max=max_epsilon)
            x_adv = torch.clamp(x_orig + delta, min=0.0, max=1.0).detach()
    return x_adv


def cloak_image(input_path: str, output_path: str) -> dict:
    model, categories = load_model()
    mean = torch.tensor(IMAGENET_MEAN).view(1, 3, 1, 1)
    std = torch.tensor(IMAGENET_STD).view(1, 3, 1, 1)

    with Image.open(input_path) as img:
        x_orig = image_to_tensor(img)

    before_idx, before_label, before_conf = predict(model, categories, x_orig, mean, std)

    best_pil = None
    after_idx, after_label, after_conf = before_idx, before_label, before_conf

    for eps in (6.0 / 255.0, 8.0 / 255.0):
        x_adv = fgsm_step(model, x_orig, before_idx, eps, mean, std)
        candidate_pil = tensor_to_pil(x_adv)
        quantized = image_to_tensor(candidate_pil)
        after_idx, after_label, after_conf = predict(model, categories, quantized, mean, std)
        best_pil = candidate_pil
        if after_idx != before_idx:
            break

    if after_idx == before_idx:
        x_pgd = pgd_fallback(
            model,
            x_orig,
            before_idx,
            max_epsilon=10.0 / 255.0,
            steps=5,
            step_size=3.0 / 255.0,
            mean=mean,
            std=std,
        )
        best_pil = tensor_to_pil(x_pgd)
        quantized = image_to_tensor(best_pil)
        after_idx, after_label, after_conf = predict(model, categories, quantized, mean, std)

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    best_pil.save(output_path, format="PNG")

    return {
        "before": {
            "label": before_label,
            "confidence": round(before_conf, 4),
        },
        "after": {
            "label": after_label,
            "confidence": round(after_conf, 4),
        },
        "outputPath": os.path.abspath(output_path),
    }


def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: python cloak.py <input_image> [output_png]"}))
        sys.exit(1)

    input_path = sys.argv[1]
    if not os.path.isfile(input_path):
        print(json.dumps({"error": f"Input file not found: {input_path}"}))
        sys.exit(1)

    if len(sys.argv) >= 3:
        output_path = sys.argv[2]
    else:
        src = Path(input_path)
        output_path = str(src.with_name(f"{src.stem}-cloaked.png"))

    result = cloak_image(input_path, output_path)
    print(json.dumps(result))


if __name__ == "__main__":
    main()
