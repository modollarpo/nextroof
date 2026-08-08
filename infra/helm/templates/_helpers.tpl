{{/* infra/helm/templates/_helpers.tpl */}}

{{- define "nextroof.namespace" -}}
{{- .Release.Namespace -}}
{{- end -}}

{{- define "nextroof.labels" -}}
app.kubernetes.io/name: nextroof
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/part-of: nextroof
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version }}
{{- end -}}

{{- define "nextroof.apiGatewayImage" -}}
{{- $reg := .Values.global.acrLoginServer -}}
{{- $repo := (index .Values "api-gateway").image.repository -}}
{{- $tag := (index .Values "api-gateway").image.tag | default .Values.global.imageTag -}}
{{- if $reg -}}{{ printf "%s/%s:%s" $reg $repo $tag }}{{ else }}{{ printf "%s:%s" $repo $tag }}{{ end -}}
{{- end -}}

{{- define "nextroof.kikiImage" -}}
{{- $reg := .Values.global.acrLoginServer -}}
{{- $repo := (index .Values "kiki-service").image.repository -}}
{{- $tag := (index .Values "kiki-service").image.tag | default .Values.global.imageTag -}}
{{- if $reg -}}{{ printf "%s/%s:%s" $reg $repo $tag }}{{ else }}{{ printf "%s:%s" $repo $tag }}{{ end -}}
{{- end -}}

{{- define "nextroof.blockchainImage" -}}
{{- $reg := .Values.global.acrLoginServer -}}
{{- $repo := (index .Values "blockchain-service").image.repository -}}
{{- $tag := (index .Values "blockchain-service").image.tag | default .Values.global.imageTag -}}
{{- if $reg -}}{{ printf "%s/%s:%s" $reg $repo $tag }}{{ else }}{{ printf "%s:%s" $repo $tag }}{{ end -}}
{{- end -}}

{{- define "nextroof.paymentsImage" -}}
{{- $reg := .Values.global.acrLoginServer -}}
{{- $repo := (index .Values "payments-service").image.repository -}}
{{- $tag := (index .Values "payments-service").image.tag | default .Values.global.imageTag -}}
{{- if $reg -}}{{ printf "%s/%s:%s" $reg $repo $tag }}{{ else }}{{ printf "%s:%s" $repo $tag }}{{ end -}}
{{- end -}}

{{- define "nextroof.frontendImage" -}}
{{- $reg := .Values.global.acrLoginServer -}}
{{- $repo := .Values.frontend.image.repository -}}
{{- $tag := .Values.frontend.image.tag | default .Values.global.imageTag -}}
{{- if $reg -}}{{ printf "%s/%s:%s" $reg $repo $tag }}{{ else }}{{ printf "%s:%s" $repo $tag }}{{ end -}}
{{- end -}}

{{/* Private DNS workaround: PG FQDN does not resolve from AKS because publicNetworkAccess=Disabled and the private zone lacks an A record for the server name. Pin FQDN -> private IP. */}}
{{- define "nextroof.hostAliases" -}}
{{- if .Values.global.hostAliases -}}
hostAliases:
{{ toYaml .Values.global.hostAliases | nindent 2 }}
{{- end -}}
{{- end -}}
