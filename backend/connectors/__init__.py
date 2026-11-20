"""Pluggable Government API and automated scraper connectors for NexusProof."""

from .registry_connectors import (
    BaseGovernmentRegistryConnector,
    BfiuIbasBankConnector,
    BppaEgpConnector,
    ConnectorMetadata,
    EcNidPassportBdrisConnector,
    GovernmentConnectorHub,
    MopaGemsCagAccConnector,
    NbrEtinLandConnector,
    RjscCorporateConnector,
    connector_hub,
)

__all__ = [
    "BaseGovernmentRegistryConnector",
    "BppaEgpConnector",
    "RjscCorporateConnector",
    "EcNidPassportBdrisConnector",
    "NbrEtinLandConnector",
    "BfiuIbasBankConnector",
    "MopaGemsCagAccConnector",
    "ConnectorMetadata",
    "GovernmentConnectorHub",
    "connector_hub",
]
