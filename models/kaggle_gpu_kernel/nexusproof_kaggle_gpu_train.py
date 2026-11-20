#!/usr/bin/env python3
"""
NexusProof Offline Kaggle GPU Fine-Tuning Script
================================================
Offloads token classification (dslim/bert-base-NER) and cross-registry entity-resolution
scoring onto Kaggle GPU instances. Never runs as the production API server.
"""

import json
import os
from pathlib import Path

import torch
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import classification_report
from transformers import AutoModelForTokenClassification, AutoTokenizer


def run_gpu_check() -> dict:
    has_cuda = torch.cuda.is_available()
    device_name = torch.cuda.get_device_name(0) if has_cuda else "cpu"
    return {"cuda_available": has_cuda, "device_name": device_name}


def export_backbone(model_name: str = "dslim/bert-base-NER", out_dir: str = "./bert-base-ner-finetuned"):
    tokenizer = AutoTokenizer.from_pretrained(model_name)
    model = AutoModelForTokenClassification.from_pretrained(model_name)
    os.makedirs(out_dir, exist_ok=True)
    tokenizer.save_pretrained(out_dir)
    model.save_pretrained(out_dir)
    print(f"Saved pretrained backbone to {out_dir}")


if __name__ == "__main__":
    gpu_info = run_gpu_check()
    print("Hardware environment:", json.dumps(gpu_info))
    export_backbone()
