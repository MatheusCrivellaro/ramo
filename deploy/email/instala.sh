#!/bin/sh
# Cria ou atualiza o recebimento de ajuda@DOMINIO na AWS. Uso: sh deploy/email/instala.sh [dominio] [regiao]
# O endereço de destino é definido à parte: python deploy/email/destino.py ENDERECO
set -eu
export MSYS_NO_PATHCONV=1 AWS_PAGER=
dominio=${1:-ramo.bio}; regiao=${2:-us-east-2}; nome=ramo-recebe-email; caixa=ajuda@$dominio
cd "$(dirname "$0")"
conta=$(aws sts get-caller-identity --query Account --output text); balde=$nome-$conta
ativo=$(aws ses describe-active-receipt-rule-set --region "$regiao" --query Metadata.Name --output text)
case "$ativo" in None|ramo) ;; *) echo "A conta já usa outro conjunto de regras ($ativo): nada foi feito."; exit 1 ;; esac

if ! aws s3api head-bucket --bucket "$balde" 2>/dev/null; then
  aws s3api create-bucket --bucket "$balde" --region "$regiao" --create-bucket-configuration LocationConstraint="$regiao" >/dev/null
fi
aws s3api put-public-access-block --bucket "$balde" --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-lifecycle-configuration --bucket "$balde" --lifecycle-configuration '{"Rules":[{"ID":"30-dias","Status":"Enabled","Filter":{},"Expiration":{"Days":30}}]}' >/dev/null
aws s3api put-bucket-policy --bucket "$balde" --policy "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Principal\":{\"Service\":\"ses.amazonaws.com\"},\"Action\":\"s3:PutObject\",\"Resource\":\"arn:aws:s3:::$balde/*\",\"Condition\":{\"StringEquals\":{\"AWS:SourceAccount\":\"$conta\"}}}]}"

papel=arn:aws:iam::$conta:role/$nome
if ! aws iam get-role --role-name $nome >/dev/null 2>&1; then
  aws iam create-role --role-name $nome --tags Key=projeto,Value=ramo --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' >/dev/null
  sleep 10
fi
aws iam put-role-policy --role-name $nome --policy-name recebe-e-encaminha --policy-document "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Action\":\"s3:GetObject\",\"Resource\":\"arn:aws:s3:::$balde/*\"},{\"Effect\":\"Allow\",\"Action\":[\"ses:SendEmail\",\"ses:SendRawEmail\"],\"Resource\":\"arn:aws:ses:$regiao:$conta:identity/*\",\"Condition\":{\"StringEquals\":{\"ses:FromAddress\":\"$caixa\"}}},{\"Effect\":\"Allow\",\"Action\":[\"logs:CreateLogStream\",\"logs:PutLogEvents\"],\"Resource\":\"arn:aws:logs:$regiao:$conta:log-group:/aws/lambda/$nome:*\"}]}"
aws logs create-log-group --region "$regiao" --log-group-name /aws/lambda/$nome 2>/dev/null || true
aws logs put-retention-policy --region "$regiao" --log-group-name /aws/lambda/$nome --retention-in-days 30

python -c "import zipfile; z = zipfile.ZipFile('funcao.zip', 'w', zipfile.ZIP_DEFLATED); z.write('encaminha.py'); z.close()"
if aws lambda get-function --region "$regiao" --function-name $nome >/dev/null 2>&1; then
  aws lambda update-function-code --region "$regiao" --function-name $nome --zip-file fileb://funcao.zip --query LastUpdateStatus --output text
else
  aws lambda create-function --region "$regiao" --function-name $nome --runtime python3.13 --architectures arm64 --memory-size 256 --timeout 60 \
    --role "$papel" --handler encaminha.handler --zip-file fileb://funcao.zip --tags projeto=ramo \
    --environment "Variables={BALDE=$balde,CAIXA=$caixa,DESTINO=success@simulator.amazonses.com}" --query State --output text
  aws lambda add-permission --region "$regiao" --function-name $nome --statement-id ses --action lambda:InvokeFunction --principal ses.amazonaws.com --source-account "$conta" >/dev/null
fi
rm -f funcao.zip
aws lambda wait function-updated-v2 --region "$regiao" --function-name $nome

aws ses describe-receipt-rule-set --region "$regiao" --rule-set-name ramo >/dev/null 2>&1 || aws ses create-receipt-rule-set --region "$regiao" --rule-set-name ramo
regra="{\"Name\":\"ajuda\",\"Enabled\":true,\"ScanEnabled\":true,\"TlsPolicy\":\"Optional\",\"Recipients\":[\"$caixa\"],\"Actions\":[{\"S3Action\":{\"BucketName\":\"$balde\"}},{\"LambdaAction\":{\"FunctionArn\":\"arn:aws:lambda:$regiao:$conta:function:$nome\",\"InvocationType\":\"Event\"}}]}"
if aws ses describe-receipt-rule --region "$regiao" --rule-set-name ramo --rule-name ajuda >/dev/null 2>&1; then
  aws ses update-receipt-rule --region "$regiao" --rule-set-name ramo --rule "$regra"
else
  aws ses create-receipt-rule --region "$regiao" --rule-set-name ramo --rule "$regra"
fi
aws ses set-active-receipt-rule-set --region "$regiao" --rule-set-name ramo
echo "Pronto. Falta o MX de $dominio: 10 inbound-smtp.$regiao.amazonaws.com, e o destino (destino.py)."
